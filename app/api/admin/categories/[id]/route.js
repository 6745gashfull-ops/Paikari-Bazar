import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { deleteCategory, updateCategory } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function PUT(request, context) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const { id } = await context.params;
    const body = await request.json();
    const result = await updateCategory(id, body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    return NextResponse.json({ category: result.category });
  } catch {
    return NextResponse.json({ error: 'ক্যাটাগরি আপডেট করা যায়নি।' }, { status: 400 });
  }
}

export async function DELETE(request, context) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const { id } = await context.params;
    const result = await deleteCategory(id);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: 'ক্যাটাগরি মুছে ফেলা যায়নি।' }, { status: 500 });
  }
}
