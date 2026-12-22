import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { deleteCoupon, toggleCouponActive, updateCoupon } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function PUT(request, context) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const { id } = await context.params;
    const body = await request.json();
    const result = await updateCoupon(id, body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    return NextResponse.json({ coupon: result.coupon });
  } catch {
    return NextResponse.json({ error: 'কুপন আপডেট করা যায়নি।' }, { status: 400 });
  }
}

export async function PATCH(request, context) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const { id } = await context.params;
    const body = await request.json();
    const result = await toggleCouponActive(id, body?.is_active);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    return NextResponse.json({ coupon: result.coupon });
  } catch {
    return NextResponse.json({ error: 'কুপন আপডেট করা যায়নি।' }, { status: 400 });
  }
}

export async function DELETE(request, context) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const { id } = await context.params;
    const result = await deleteCoupon(id);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'কুপন মুছে ফেলা যায়নি।' }, { status: 400 });
  }
}
