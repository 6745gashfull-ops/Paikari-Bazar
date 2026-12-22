import { NextResponse } from 'next/server';
import { getSiteSettings } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await getSiteSettings();
    return NextResponse.json({ settings });
  } catch {
    return NextResponse.json(
      { error: 'সেটিংস লোড করা যায়নি।' },
      { status: 500 }
    );
  }
}
