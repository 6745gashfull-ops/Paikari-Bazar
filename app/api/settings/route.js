import { NextResponse } from 'next/server';
import { getSiteSettings } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await getSiteSettings();
    return NextResponse.json({ settings });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'সেটিংস লোড করা যায়নি।' },
      { status: 500 }
    );
  }
}
