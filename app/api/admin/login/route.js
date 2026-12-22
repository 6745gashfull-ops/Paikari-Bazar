import { NextResponse } from 'next/server';
import { verifyAdminCredentials } from '@/lib/repository';
import { signAdminToken } from '@/lib/auth';
import { buildRateLimitResponse, checkRateLimit, getClientIp, resetRateLimit } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const ip = getClientIp(request);
  const gate = checkRateLimit({
    key: 'admin-login',
    ip,
    limit: 12,
    windowMs: 10 * 60 * 1000,
  });
  if (!gate.allowed) {
    return buildRateLimitResponse(
      gate.retryAfterSec,
      'অতিরিক্ত লগইন প্রচেষ্টা হয়েছে। কয়েক মিনিট পর আবার চেষ্টা করুন।'
    );
  }

  try {
    const body = await request.json();
    const result = await verifyAdminCredentials({
      username: body?.username,
      password: body?.password,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 401 });
    }
    resetRateLimit({ key: 'admin-login', ip });
    const token = signAdminToken(result.admin);
    return NextResponse.json({ admin: result.admin, token });
  } catch {
    return NextResponse.json({ error: 'লগইন অনুরোধটি সঠিক নয়।' }, { status: 400 });
  }
}
