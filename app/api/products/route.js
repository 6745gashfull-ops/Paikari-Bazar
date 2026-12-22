import { NextResponse } from 'next/server';
import { listProducts } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const categoryId = searchParams.get('categoryId') || null;
    const subcategoryId = searchParams.get('subcategoryId') || null;
    const sort = searchParams.get('sort') || 'featured';

    const products = await listProducts({
      search,
      categoryId,
      subcategoryId,
      sort,
      includeInactive: false,
      publicOnly: true,
    });
    return NextResponse.json({ products });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'পণ্য লোড করা যায়নি।' },
      { status: 500 }
    );
  }
}
