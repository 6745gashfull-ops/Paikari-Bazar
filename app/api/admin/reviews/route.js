import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { getAdminReviewsGrouped } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const data = await getAdminReviewsGrouped();
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'রিভিউ তথ্য লোড করা যায়নি।' },
      { status: 500 }
    );
  }
}
