import { NextResponse } from 'next/server';
import { bootstrapFirstAdmin } from '@/lib/repository';
import {
  attachAdminSessionCookie,
  isSessionSecretConfigured,
  signAdminToken,
} from '@/lib/auth';
import { buildRateLimitResponse, checkRateLimitAsync, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const ip = getClientIp(request);
  const gate = await checkRateLimitAsync({
    key: 'admin-bootstrap',
    ip,
    limit: 6,
    windowMs: 60 * 60 * 1000,
  });
  if (!gate.allowed) {
    return buildRateLimitResponse(
      gate.retryAfterSec,
      'অতিরিক্ত অনুরোধ পাঠানো হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।'
    );
  }

  if (!isSessionSecretConfigured()) {
    return NextResponse.json(
      { error: 'সার্ভার এনভায়রনমেন্টে ADMIN_SESSION_SECRET সেট করা নেই।' },
      { status: 500 }
    );
  }

  try {
    const body = await request.json();
    const result = await bootstrapFirstAdmin({
      name: body?.name,
      username: body?.username,
      password: body?.password,
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status || 400 }
      );
    }

    const token = signAdminToken(result.admin);
    const response = NextResponse.json({ admin: result.admin, token }, { status: 201 });
    return attachAdminSessionCookie(response, request, token);
  } catch {
    return NextResponse.json(
      { error: 'অ্যাডমিন অ্যাকাউন্ট তৈরি করা যায়নি।' },
      { status: 400 }
    );
  }
}
