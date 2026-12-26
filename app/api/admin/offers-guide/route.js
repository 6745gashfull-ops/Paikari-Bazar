import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { getSiteSettings, updateOffersGuideSettings } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const settings = await getSiteSettings();
    return NextResponse.json({ settings });
  } catch {
    return NextResponse.json(
      { error: 'রেফার ও কুপন গাইড তথ্য লোড করা যায়নি।' },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const body = await request.json();
    const result = await updateOffersGuideSettings(body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    return NextResponse.json({ settings: result.settings });
  } catch {
    return NextResponse.json(
      { error: 'রেফার ও কুপন গাইড সংরক্ষণ করা যায়নি।' },
      { status: 400 }
    );
  }
}
