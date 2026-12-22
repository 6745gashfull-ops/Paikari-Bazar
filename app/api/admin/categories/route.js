import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { createCategory, listCategoriesWithSubcategories } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const categories = await listCategoriesWithSubcategories();
    return NextResponse.json({ categories });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'ক্যাটাগরি লোড করা যায়নি।' },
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
    const result = await createCategory(body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    return NextResponse.json({ category: result.category }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'অবৈধ ক্যাটাগরি তথ্য।' }, { status: 400 });
  }
}
