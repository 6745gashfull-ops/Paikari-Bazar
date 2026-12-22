import { headers } from 'next/headers';
import { isSafeImageUrl } from './commerce';

const HOST_HEADER_RE = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/;

export async function resolveSiteOrigin() {
  const configured = String(process.env.APP_URL || '').trim();
  if (configured && configured !== 'MY_APP_URL') {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed APP_URL
    }
  }

  try {
    const hdrs = await headers();
    const rawHost = String(hdrs.get('x-forwarded-host') || hdrs.get('host') || '')
      .split(',')[0]
      .trim();
    const rawProto = String(hdrs.get('x-forwarded-proto') || 'https')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const proto = rawProto === 'http' ? 'http' : 'https';
    if (rawHost && HOST_HEADER_RE.test(rawHost)) {
      return `${proto}://${rawHost}`;
    }
  } catch {
    // headers() unavailable during static checks
  }

  return 'http://localhost:3000';
}

export function toAbsoluteSeoUrl(origin, pathOrUrl) {
  const raw = String(pathOrUrl || '').trim();
  if (!raw || !isSafeImageUrl(raw)) return '';
  if (raw.startsWith('https://') || raw.startsWith('http://')) {
    return raw;
  }
  const cleanOrigin = String(origin || '').replace(/\/+$/, '');
  if (!cleanOrigin) return '';
  if (raw.startsWith('/')) {
    return `${cleanOrigin}${raw}`;
  }
  return '';
}

export function serializeJsonLd(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
