import { NextResponse } from 'next/server';
import { bootstrapFirstAdmin } from '@/lib/repository';
import { signAdminToken } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const body = await request.json();
    const result = await bootstrapFirstAdmin({
      name: body?.name,
      username: body?.username,
      password: body?.password,
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status || 400 }
      );
    }

    const token = signAdminToken(result.admin);
    return NextResponse.json({ admin: result.admin, token }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'অ্যাডমিন অ্যাকাউন্ট তৈরি করা যায়নি।' },
      { status: 400 }
    );
  }
}
