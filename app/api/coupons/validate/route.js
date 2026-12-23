import { NextResponse } from 'next/server';
import { validateCouponForCart } from '@/lib/repository';
import { buildRateLimitResponse, checkRateLimitAsync, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const gate = await checkRateLimitAsync({
    key: 'coupons-validate',
    ip: getClientIp(request),
    limit: 40,
    windowMs: 60 * 1000,
  });
  if (!gate.allowed) {
    return buildRateLimitResponse(
      gate.retryAfterSec,
      'অতিরিক্ত কুপন যাচাই করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।'
    );
  }

  try {
    const body = await request.json();
    const result = await validateCouponForCart(body?.code, body?.items, body?.phone);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status || 400 }
      );
    }
    return NextResponse.json({ coupon: result.coupon });
  } catch {
    return NextResponse.json(
      { error: 'কুপন যাচাই করা যায়নি।' },
      { status: 400 }
    );
  }
}
