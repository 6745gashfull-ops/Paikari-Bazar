import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { createSocialLink, listSocialLinks } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const links = await listSocialLinks({ activeOnly: false });
    return NextResponse.json({ links });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'সোশ্যাল লিংক লোড করা যায়নি।' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const body = await request.json();
    const result = await createSocialLink(body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    return NextResponse.json({ link: result.link }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'সোশ্যাল লিংক সংরক্ষণ করা যায়নি।' }, { status: 400 });
  }
}
