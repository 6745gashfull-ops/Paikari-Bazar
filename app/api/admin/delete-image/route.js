import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { cleanupUnusedGitHubImages } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const rawUrl = String(body?.url || '').trim();
    if (!rawUrl) {
      return NextResponse.json({ ok: true, deleted: [], skipped: [] });
    }

    const result = await cleanupUnusedGitHubImages([rawUrl], {
      reason: 'admin-draft-discarded',
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'ছবি মুছে ফেলা যায়নি।' },
      { status: 500 }
    );
  }
}
