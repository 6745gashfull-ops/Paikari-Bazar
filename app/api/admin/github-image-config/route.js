import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { getGitHubImageConfig, updateGitHubImageConfig } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const config = await getGitHubImageConfig({ includeToken: false });
    return NextResponse.json({ config });
  } catch {
    return NextResponse.json(
      { error: 'GitHub ইমেজ কনফিগ লোড করা যায়নি।' },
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
    const result = await updateGitHubImageConfig(body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    return NextResponse.json({ config: result.config });
  } catch {
    return NextResponse.json(
      { error: 'GitHub ইমেজ কনফিগ সংরক্ষণ করা যায়নি।' },
      { status: 400 }
    );
  }
}
