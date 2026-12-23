import { NextResponse } from 'next/server';
import { validateCheckoutPayload } from '@/lib/commerce';
import { createOrder } from '@/lib/repository';
import { buildRateLimitResponse, checkRateLimitAsync, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const gate = await checkRateLimitAsync({
    key: 'orders-create',
    ip: getClientIp(request),
    limit: 20,
    windowMs: 10 * 60 * 1000,
  });
  if (!gate.allowed) {
    return buildRateLimitResponse(
      gate.retryAfterSec,
      'অতিরিক্ত অর্ডার অনুরোধ পাঠানো হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।'
    );
  }

  try {
    const body = await request.json();
    const validation = validateCheckoutPayload(body);
    if (!validation.valid) {
      return NextResponse.json(
        { error: 'অনুগ্রহ করে প্রয়োজনীয় তথ্যগুলো সঠিকভাবে পূরণ করুন।', errors: validation.errors },
        { status: 400 }
      );
    }

    const result = await createOrder(validation.clean);
    if (!result.ok) {
      return NextResponse.json(
        {
          error: result.error || 'অর্ডার জমা দেওয়া যায়নি।',
          ...(result.priceChanged
            ? {
                priceChanged: true,
                updatedProducts: result.updatedProducts,
                updatedDeliveryCharge: result.updatedDeliveryCharge,
              }
            : {}),
        },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json({ order: result.order }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'অবৈধ অর্ডার তথ্য।' },
      { status: 400 }
    );
  }
}
