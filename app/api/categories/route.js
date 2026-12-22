import { NextResponse } from 'next/server';
import { listCategoriesWithSubcategories } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const categories = await listCategoriesWithSubcategories();
    return NextResponse.json({ categories });
  } catch {
    return NextResponse.json(
      { error: 'ক্যাটাগরি লোড করা যায়নি।' },
      { status: 500 }
    );
  }
}
