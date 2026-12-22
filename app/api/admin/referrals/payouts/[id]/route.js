import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { deleteReferralPayout } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function DELETE(request, { params }) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const { id } = await params;
    const result = await deleteReferralPayout(id);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    return NextResponse.json({ dashboard: result.dashboard });
  } catch {
    return NextResponse.json({ error: 'পেমেন্ট রেকর্ড মুছে ফেলা যায়নি।' }, { status: 400 });
  }
}
