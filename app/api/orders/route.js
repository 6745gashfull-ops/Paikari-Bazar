import { NextResponse } from 'next/server';
import { validateCheckoutPayload } from '@/lib/commerce';
import { createOrder } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function POST(request) {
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
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'অবৈধ অর্ডার তথ্য।' },
      { status: 400 }
    );
  }
}
