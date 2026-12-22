import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { createCoupon, listCoupons } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const coupons = await listCoupons();
    return NextResponse.json({ coupons });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'কুপন তালিকা লোড করা যায়নি।' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const body = await request.json();
    const result = await createCoupon(body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    return NextResponse.json({ coupon: result.coupon }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'অবৈধ কুপন তথ্য।' }, { status: 400 });
  }
}
