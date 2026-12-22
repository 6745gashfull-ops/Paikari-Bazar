import { NextResponse } from 'next/server';
import { validateCouponForCart } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function POST(request) {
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
