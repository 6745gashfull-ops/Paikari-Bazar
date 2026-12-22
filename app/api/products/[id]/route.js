import { NextResponse } from 'next/server';
import { getProductById } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET(_request, context) {
  try {
    const { id } = await context.params;
    const product = await getProductById(id, { publicOnly: true });
    if (!product || product.is_active === false) {
      return NextResponse.json({ error: 'পণ্যটি পাওয়া যায়নি।' }, { status: 404 });
    }
    return NextResponse.json({ product });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'পণ্যের তথ্য লোড করা যায়নি।' },
      { status: 500 }
    );
  }
}
