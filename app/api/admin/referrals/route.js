import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { getReferralDashboard } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const dashboard = await getReferralDashboard();
    return NextResponse.json(dashboard);
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'রেফারেল তথ্য লোড করা যায়নি।' },
      { status: 500 }
    );
  }
}
