import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { createSubcategory } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const body = await request.json();
    const result = await createSubcategory(body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    return NextResponse.json({ subcategory: result.subcategory }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'অবৈধ সাব-ক্যাটাগরি তথ্য।' }, { status: 400 });
  }
}
