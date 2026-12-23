import { NextResponse } from 'next/server';
import { validateOrderTrackPayload } from '@/lib/commerce';
import { trackOrdersByPhone } from '@/lib/repository';
import { buildRateLimitResponse, checkRateLimitAsync, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const gate = await checkRateLimitAsync({
    key: 'orders-track',
    ip: getClientIp(request),
    limit: 30,
    windowMs: 60 * 1000,
  });
  if (!gate.allowed) {
    return buildRateLimitResponse(
      gate.retryAfterSec,
      'অতিরিক্ত অর্ডার অনুসন্ধান করা হয়েছে। ১ মিনিট পর আবার চেষ্টা করুন।'
    );
  }

  try {
    const body = await request.json();
    const validation = validateOrderTrackPayload(body);
    if (!validation.valid) {
      const firstError =
        Object.values(validation.errors)[0] || 'সঠিক মোবাইল নম্বর লিখুন।';
      return NextResponse.json(
        { error: firstError, errors: validation.errors },
        { status: 400 }
      );
    }

    const result = await trackOrdersByPhone(validation.clean.phone_digits);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error || 'কোনো অর্ডার পাওয়া যায়নি।' },
        { status: result.status || 404 }
      );
    }

    return NextResponse.json({
      orders: result.orders,
      count: result.orders.length,
    });
  } catch {
    return NextResponse.json(
      { error: 'অবৈধ অনুরোধ। অনুগ্রহ করে আবার চেষ্টা করুন।' },
      { status: 400 }
    );
  }
}
