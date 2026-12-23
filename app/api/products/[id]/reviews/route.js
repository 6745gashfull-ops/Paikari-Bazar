import { NextResponse } from 'next/server';
import { createProductReview, listProductReviews } from '@/lib/repository';
import { buildRateLimitResponse, checkRateLimitAsync, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function GET(_request, context) {
  try {
    const { id } = await context.params;
    const prodId = Number(id);
    if (!Number.isInteger(prodId) || prodId <= 0) {
      return NextResponse.json({ error: 'অবৈধ পণ্য আইডি।' }, { status: 400 });
    }
    const data = await listProductReviews(prodId);
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: 'রিভিউ লোড করা যায়নি।' },
      { status: 500 }
    );
  }
}

export async function POST(request, context) {
  const gate = await checkRateLimitAsync({
    key: 'product-review-post',
    ip: getClientIp(request),
    limit: 10,
    windowMs: 10 * 60 * 1000,
  });
  if (!gate.allowed) {
    return buildRateLimitResponse(
      gate.retryAfterSec,
      'অতিরিক্ত রিভিউ পাঠানো হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।'
    );
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const result = await createProductReview(id, body);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, errors: result.errors || null },
        { status: result.status || 400 }
      );
    }
    return NextResponse.json(
      {
        review: result.review,
        reviews: result.reviews,
        summary: result.summary,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: 'রিভিউ জমা দেওয়া যায়নি।' }, { status: 400 });
  }
}
