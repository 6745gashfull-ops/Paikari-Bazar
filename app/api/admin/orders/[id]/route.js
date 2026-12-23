import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { updateOrderStatus } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function PATCH(request, context) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const { id } = await context.params;
    const body = await request.json();
    const result = await updateOrderStatus(id, body?.status, body?.courier_note);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    return NextResponse.json({ order: result.order });
  } catch (err) {
    const status = Number(err?.status) || 400;
    return NextResponse.json(
      { error: status === 503 ? err.message : 'অর্ডার স্ট্যাটাস আপডেট করা যায়নি।' },
      { status }
    );
  }
}
