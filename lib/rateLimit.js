import { isIP } from 'node:net';
import { NextResponse } from 'next/server';
import { getPostgresPool } from './db';

const globalLimiterRef = globalThis;
if (!globalLimiterRef.__PB_RATE_LIMIT_STORE__) {
  globalLimiterRef.__PB_RATE_LIMIT_STORE__ = new Map();
}

const MAX_STORE_ENTRIES = 5000;

function getStore() {
  return globalLimiterRef.__PB_RATE_LIMIT_STORE__;
}

function pruneExpired(store, nowMs) {
  if (store.size <= MAX_STORE_ENTRIES) return;
  for (const [k, entry] of store.entries()) {
    if (!entry || entry.expiresAt <= nowMs) {
      store.delete(k);
    }
  }
  if (store.size > MAX_STORE_ENTRIES) {
    const excess = store.size - Math.floor(MAX_STORE_ENTRIES * 0.75);
    let removed = 0;
    for (const k of store.keys()) {
      store.delete(k);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

function sanitizeIp(raw) {
  const clean = String(raw || '').trim().slice(0, 64);
  if (!clean || isIP(clean) === 0) return '';
  return clean;
}

export function getClientIp(request) {
  if (!request || typeof request.headers?.get !== 'function') {
    return 'unknown';
  }
  const forwardedFor = String(request.headers.get('x-forwarded-for') || '')
    .split(',')[0]
    .trim();
  const safeForwarded = sanitizeIp(forwardedFor);
  if (safeForwarded) {
    return safeForwarded;
  }
  const realIp = sanitizeIp(request.headers.get('x-real-ip'));
  if (realIp) {
    return realIp;
  }
  return 'unknown';
}

function buildBucketKey(key, ip) {
  const cleanKey = String(key || 'default').replace(/[^a-zA-Z0-9._:-]/g, '_').slice(0, 80);
  const cleanIp = String(ip || 'unknown').slice(0, 64);
  return `${cleanKey}:${cleanIp}`.slice(0, 180);
}

export function checkRateLimit({
  key,
  ip = 'unknown',
  limit = 20,
  windowMs = 60_000,
  nowMs = Date.now(),
}) {
  const store = getStore();
  pruneExpired(store, nowMs);

  const bucketKey = buildBucketKey(key, ip);
  const safeLimit = Math.max(1, Number(limit) || 1);
  const safeWindow = Math.max(1000, Number(windowMs) || 60_000);

  const existing = store.get(bucketKey);
  if (!existing || existing.expiresAt <= nowMs) {
    const fresh = { count: 1, expiresAt: nowMs + safeWindow };
    store.set(bucketKey, fresh);
    return {
      allowed: true,
      remaining: Math.max(0, safeLimit - 1),
      retryAfterSec: 0,
    };
  }

  if (existing.count >= safeLimit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.expiresAt - nowMs) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, safeLimit - existing.count),
    retryAfterSec: 0,
  };
}

export async function checkRateLimitAsync({
  key,
  ip = 'unknown',
  limit = 20,
  windowMs = 60_000,
}) {
  const bucketKey = buildBucketKey(key, ip);
  const safeLimit = Math.max(1, Number(limit) || 1);
  const safeWindow = Math.max(1000, Number(windowMs) || 60_000);
  const windowSec = Math.max(1, Math.ceil(safeWindow / 1000));

  let pool = null;
  try {
    pool = await getPostgresPool();
  } catch {
    // If DB is temporarily unreachable, fall back to local process limiter so auth/API limits stay active
    return checkRateLimit({ key, ip, limit: safeLimit, windowMs: safeWindow });
  }

  if (!pool) {
    return checkRateLimit({ key, ip, limit: safeLimit, windowMs: safeWindow });
  }

  try {
    // Opportunistic cleanup (~2% of requests) keeps rate_limits table compact without background cron
    if (Math.random() < 0.02) {
      pool.query('DELETE FROM rate_limits WHERE expires_at <= NOW()').catch(() => {});
    }

    const { rows } = await pool.query(
      `INSERT INTO rate_limits (bucket_key, count, expires_at)
       VALUES ($1, 1, NOW() + make_interval(secs => $2))
       ON CONFLICT (bucket_key) DO UPDATE SET
         count = CASE
           WHEN rate_limits.expires_at <= NOW() THEN 1
           ELSE rate_limits.count + 1
         END,
         expires_at = CASE
           WHEN rate_limits.expires_at <= NOW() THEN NOW() + make_interval(secs => $2)
           ELSE rate_limits.expires_at
         END
       RETURNING count, GREATEST(1, CEIL(EXTRACT(EPOCH FROM (expires_at - NOW()))))::int AS retry_after_sec`,
      [bucketKey, windowSec]
    );

    const row = rows[0];
    const count = Number(row?.count) || 1;
    const retryAfterSec = Math.max(1, Number(row?.retry_after_sec) || 1);
    if (count > safeLimit) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec,
      };
    }

    return {
      allowed: true,
      remaining: Math.max(0, safeLimit - count),
      retryAfterSec: 0,
    };
  } catch {
    return checkRateLimit({ key, ip, limit: safeLimit, windowMs: safeWindow });
  }
}

export function resetRateLimit({ key, ip = 'unknown' }) {
  const store = getStore();
  store.delete(buildBucketKey(key, ip));
}

export async function resetRateLimitAsync({ key, ip = 'unknown' }) {
  resetRateLimit({ key, ip });
  try {
    const pool = await getPostgresPool();
    if (!pool) return;
    await pool.query('DELETE FROM rate_limits WHERE bucket_key = $1', [
      buildBucketKey(key, ip),
    ]);
  } catch {
    // Best-effort cleanup
  }
}

export function buildRateLimitResponse(retryAfterSec, message) {
  return NextResponse.json(
    {
      error:
        message ||
        'অতিরিক্ত অনুরোধ পাঠানো হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
    },
    {
      status: 429,
      headers: {
        'Retry-After': String(Math.max(1, Number(retryAfterSec) || 60)),
      },
    }
  );
}
