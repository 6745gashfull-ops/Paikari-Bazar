import crypto from 'node:crypto';

const SCRYPT_KEYLEN = 64;
export const SESSION_TTL_DAYS = 15;
export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * SESSION_TTL_DAYS; // 15 days
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * SESSION_TTL_DAYS;
export const ADMIN_SESSION_COOKIE = 'pb_admin_session';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function isSessionSecretConfigured() {
  const configured = process.env.ADMIN_SESSION_SECRET;
  return typeof configured === 'string' && configured.trim().length >= 16;
}

function getSigningSecret() {
  const configured = process.env.ADMIN_SESSION_SECRET;
  if (typeof configured === 'string' && configured.trim().length >= 16) {
    return configured.trim();
  }
  throw new Error('ADMIN_SESSION_SECRET is missing or shorter than 16 characters.');
}

export function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 6) {
    throw new Error('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, keyHex] = parts;
  if (!salt || !keyHex) {
    return false;
  }
  try {
    const expected = Buffer.from(keyHex, 'hex');
    const actual = crypto.scryptSync(password, salt, expected.length);
    if (actual.length !== expected.length) {
      return false;
    }
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function signAdminToken(admin, nowMs = Date.now()) {
  const secret = getSigningSecret();
  const payload = {
    sub: String(admin.id),
    username: String(admin.username),
    name: String(admin.name),
    iat: nowMs,
    exp: nowMs + SESSION_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifyAdminToken(token, nowMs = Date.now()) {
  if (typeof token !== 'string' || !token.includes('.')) {
    return null;
  }
  const [encodedPayload, providedSig] = token.split('.');
  if (!encodedPayload || !providedSig) {
    return null;
  }
  try {
    const secret = getSigningSecret();
    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(encodedPayload)
      .digest('base64url');

    const providedBuf = Buffer.from(providedSig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (providedBuf.length !== expectedBuf.length) {
      return null;
    }
    if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) {
      return null;
    }

    const decoded = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp <= nowMs) {
      return null;
    }
    if (!decoded.username || !decoded.sub) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function readCookie(request, cookieName) {
  if (request?.cookies && typeof request.cookies.get === 'function') {
    const value = request.cookies.get(cookieName)?.value;
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }
  const cookieHeader = request?.headers?.get?.('cookie') || '';
  if (!cookieHeader) {
    return '';
  }
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) continue;
    const key = part.slice(0, eqIndex).trim();
    if (key === cookieName) {
      const rawVal = part.slice(eqIndex + 1).trim();
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return rawVal;
      }
    }
  }
  return '';
}

function hasValidCsrfGuard(request) {
  const xhr = String(request?.headers?.get?.('x-requested-with') || '')
    .trim()
    .toLowerCase();
  if (xhr === 'xmlhttprequest') {
    return true;
  }
  const origin = String(request?.headers?.get?.('origin') || '').trim();
  const host = String(
    request?.headers?.get?.('x-forwarded-host') || request?.headers?.get?.('host') || ''
  )
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (!origin || !host) {
    return false;
  }
  try {
    return new URL(origin).host.toLowerCase() === host;
  } catch {
    return false;
  }
}

export function isSecureRequest(request) {
  const forwardedProto = String(request?.headers?.get?.('x-forwarded-proto') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (forwardedProto === 'https') return true;
  if (forwardedProto === 'http') return false;
  return String(request?.url || '').startsWith('https://');
}

export function attachAdminSessionCookie(response, request, token) {
  const secure = isSecureRequest(request);
  response.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: secure ? 'none' : 'lax',
    secure,
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return response;
}

export function clearAdminSessionCookie(response, request) {
  const secure = isSecureRequest(request);
  response.cookies.set(ADMIN_SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: secure ? 'none' : 'lax',
    secure,
    path: '/',
    maxAge: 0,
  });
  return response;
}

export function authenticateAdminRequest(request) {
  const authHeader = request?.headers?.get?.('authorization') || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (!token) {
      return null;
    }
    return verifyAdminToken(token);
  }

  const cookieToken = readCookie(request, ADMIN_SESSION_COOKIE);
  if (!cookieToken) {
    return null;
  }

  const method = String(request?.method || 'GET').toUpperCase();
  if (MUTATING_METHODS.has(method) && !hasValidCsrfGuard(request)) {
    return null;
  }

  return verifyAdminToken(cookieToken);
}

export function getEnvAdminConfig() {
  const username = (process.env.ADMIN_USERNAME || '').trim();
  const password = (process.env.ADMIN_PASSWORD || '').trim();
  if (username && password) {
    return { username, password };
  }
  return null;
}
