import { NextResponse } from 'next/server';
import { listSocialLinks } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const links = await listSocialLinks({ activeOnly: true });
    return NextResponse.json({ links });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'সোশ্যাল লিংক লোড করা যায়নি।' },
      { status: 500 }
    );
  }
}
