import { NextResponse } from 'next/server';
import {
  attachAdminSessionCookie,
  authenticateAdminRequest,
  isSessionSecretConfigured,
  signAdminToken,
} from '@/lib/auth';
import { getAdminProfile, updateAdminProfile } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const profile = await getAdminProfile(admin.sub);
    if (!profile) {
      return NextResponse.json({ error: 'অ্যাডমিন প্রোফাইল পাওয়া যায়নি।' }, { status: 404 });
    }
    return NextResponse.json({ admin: profile });
  } catch {
    return NextResponse.json(
      { error: 'প্রোফাইল লোড করা যায়নি।' },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  if (!isSessionSecretConfigured()) {
    return NextResponse.json(
      { error: 'সার্ভার এনভায়রনমেন্টে ADMIN_SESSION_SECRET সেট করা নেই।' },
      { status: 500 }
    );
  }
  try {
    const body = await request.json();
    const result = await updateAdminProfile(admin.sub, body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    const token = signAdminToken(result.admin);
    const response = NextResponse.json({ admin: result.admin, token });
    return attachAdminSessionCookie(response, request, token);
  } catch {
    return NextResponse.json({ error: 'প্রোফাইল আপডেট করা যায়নি।' }, { status: 400 });
  }
}
