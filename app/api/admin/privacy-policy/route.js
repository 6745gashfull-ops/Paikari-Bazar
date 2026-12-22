import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { getSiteSettings, updatePrivacyPolicy } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const settings = await getSiteSettings();
    return NextResponse.json({ privacy_policy: settings.privacy_policy || '' });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'প্রাইভেসি পলিসি লোড করা যায়নি।' },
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
    const result = await updatePrivacyPolicy(body?.privacy_policy);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    return NextResponse.json({ privacy_policy: result.privacy_policy, settings: result.settings });
  } catch {
    return NextResponse.json({ error: 'প্রাইভেসি পলিসি সংরক্ষণ করা যায়নি।' }, { status: 400 });
  }
}
