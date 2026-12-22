import { NextResponse } from 'next/server';
import { verifyAdminCredentials } from '@/lib/repository';
import { signAdminToken } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const body = await request.json();
    const result = await verifyAdminCredentials({
      username: body?.username,
      password: body?.password,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 401 });
    }
    const token = signAdminToken(result.admin);
    return NextResponse.json({ admin: result.admin, token });
  } catch {
    return NextResponse.json({ error: 'লগইন অনুরোধটি সঠিক নয়।' }, { status: 400 });
  }
}
