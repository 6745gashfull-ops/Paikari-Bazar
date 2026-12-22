import { NextResponse } from 'next/server';
import { validateOrderTrackPayload } from '@/lib/commerce';
import { trackOrdersByPhone } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function POST(request) {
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
