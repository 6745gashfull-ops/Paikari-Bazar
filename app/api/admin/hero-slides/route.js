import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { createHeroSlide, listHeroSlides } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const slides = await listHeroSlides();
    return NextResponse.json({ slides });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'স্লাইডার ছবি লোড করা যায়নি।' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const body = await request.json();
    const result = await createHeroSlide(body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    return NextResponse.json({ slide: result.slide }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'স্লাইডার ছবি যোগ করা যায়নি।' }, { status: 400 });
  }
}
