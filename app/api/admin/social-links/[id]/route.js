import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { deleteSocialLink, updateSocialLink } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function PUT(request, { params }) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const { id } = await params;
    const body = await request.json();
    const result = await updateSocialLink(id, body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    return NextResponse.json({ link: result.link });
  } catch {
    return NextResponse.json({ error: 'সোশ্যাল লিংক আপডেট করা যায়নি।' }, { status: 400 });
  }
}

export async function DELETE(request, { params }) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const { id } = await params;
    const result = await deleteSocialLink(id);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'সোশ্যাল লিংক মুছে ফেলা যায়নি।' }, { status: 400 });
  }
}
