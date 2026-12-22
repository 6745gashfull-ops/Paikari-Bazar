import { NextResponse } from 'next/server';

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

export function getClientIp(request) {
  if (!request || typeof request.headers?.get !== 'function') {
    return 'unknown';
  }
  const forwardedFor = String(request.headers.get('x-forwarded-for') || '')
    .split(',')[0]
    .trim();
  if (forwardedFor) {
    return forwardedFor.slice(0, 64);
  }
  const realIp = String(request.headers.get('x-real-ip') || '').trim();
  if (realIp) {
    return realIp.slice(0, 64);
  }
  return 'unknown';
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

  const bucketKey = `${String(key || 'default')}:${String(ip || 'unknown')}`;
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

export function resetRateLimit({ key, ip = 'unknown' }) {
  const store = getStore();
  store.delete(`${String(key || 'default')}:${String(ip || 'unknown')}`);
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
