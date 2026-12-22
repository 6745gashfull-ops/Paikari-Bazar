import { NextResponse } from 'next/server';
import { listHeroSlides } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const slides = await listHeroSlides();
    return NextResponse.json({ slides });
  } catch {
    return NextResponse.json(
      { error: 'স্লাইডার ছবি লোড করা যায়নি।' },
      { status: 500 }
    );
  }
}
