import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { getGitHubImageConfig } from '@/lib/repository';
import { normalizeGitHubRepoInput } from '@/lib/githubImageCore';
import { testGitHubImageRepositoryConnection } from '@/lib/githubImageServer';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const body = await request.json().catch(() => ({}));
    const saved = await getGitHubImageConfig({ includeToken: true });

    const candidate = {
      github_image_token:
        String(body?.github_image_token || '').trim() || saved.github_image_token,
      github_image_repo:
        normalizeGitHubRepoInput(body?.github_image_repo) || saved.github_image_repo,
      github_image_branch:
        String(body?.github_image_branch || '').trim() || saved.github_image_branch || 'main',
    };

    const result = await testGitHubImageRepositoryConnection(candidate);
    if (!result.ok) {
      return NextResponse.json(result, { status: 400 });
    }
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { ok: false, error: 'GitHub সংযোগ যাচাই করা যায়নি।' },
      { status: 500 }
    );
  }
}
