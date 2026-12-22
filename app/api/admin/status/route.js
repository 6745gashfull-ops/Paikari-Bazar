import { NextResponse } from 'next/server';
import { getAdminSetupStatus } from '@/lib/repository';
import { authenticateAdminRequest } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const status = await getAdminSetupStatus();
    const session = authenticateAdminRequest(request);
    return NextResponse.json({
      hasAdmin: status.hasAdmin,
      databaseMode: status.databaseMode,
      authenticated: Boolean(session),
      admin: session
        ? { id: session.sub, name: session.name, username: session.username }
        : null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'অ্যাডমিন স্ট্যাটাস যাচাই করা যায়নি।' },
      { status: 500 }
    );
  }
}
