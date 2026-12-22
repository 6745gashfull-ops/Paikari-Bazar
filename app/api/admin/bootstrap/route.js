import { NextResponse } from 'next/server';
import { bootstrapFirstAdmin } from '@/lib/repository';
import { signAdminToken } from '@/lib/auth';
import { buildRateLimitResponse, checkRateLimit, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const ip = getClientIp(request);
  const gate = checkRateLimit({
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
    return NextResponse.json({ admin: result.admin, token }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'অ্যাডমিন অ্যাকাউন্ট তৈরি করা যায়নি।' },
      { status: 400 }
    );
  }
}
