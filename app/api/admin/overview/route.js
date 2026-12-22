import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { getAdminOverview } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন। অনুগ্রহ করে লগইন করুন।' }, { status: 401 });
  }
  try {
    const overview = await getAdminOverview();
    return NextResponse.json(overview);
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'ড্যাশবোর্ড তথ্য লোড করা যায়নি।' },
      { status: 500 }
    );
  }
}
