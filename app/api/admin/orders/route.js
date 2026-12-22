import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { listOrders } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const orders = await listOrders();
    return NextResponse.json({ orders });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'অর্ডার তালিকা লোড করা যায়নি।' },
      { status: 500 }
    );
  }
}
