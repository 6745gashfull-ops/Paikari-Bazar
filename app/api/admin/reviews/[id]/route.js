import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { deleteProductReview } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function DELETE(request, context) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const { id } = await context.params;
    const result = await deleteProductReview(id);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    return NextResponse.json({
      deleted: true,
      groups: result.groups,
      totals: result.totals,
    });
  } catch {
    return NextResponse.json({ error: 'রিভিউ মুছে ফেলা যায়নি।' }, { status: 500 });
  }
}
