import { NextResponse } from 'next/server';
import { validateReferralCheckPayload } from '@/lib/commerce';
import { checkReferralPartnerBalance } from '@/lib/repository';
import { buildRateLimitResponse, checkRateLimitAsync, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const gate = await checkRateLimitAsync({
    key: 'referrals-check',
    ip: getClientIp(request),
    limit: 30,
    windowMs: 60 * 1000,
  });
  if (!gate.allowed) {
    return buildRateLimitResponse(
      gate.retryAfterSec,
      'অতিরিক্ত অনুসন্ধান করা হয়েছে। ১ মিনিট পর আবার চেষ্টা করুন।'
    );
  }

  try {
    const body = await request.json();
    const validation = validateReferralCheckPayload(body);
    if (!validation.valid) {
      const firstError =
        Object.values(validation.errors)[0] || 'সঠিক রেফারেল মোবাইল নম্বর লিখুন।';
      return NextResponse.json(
        { error: firstError, errors: validation.errors },
        { status: 400 }
      );
    }

    const result = await checkReferralPartnerBalance(validation.clean.referral_number);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error || 'তথ্য পাওয়া যায়নি।' },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json({
      rule: result.rule,
      partner: result.partner,
    });
  } catch {
    return NextResponse.json(
      { error: 'অবৈধ অনুরোধ। অনুগ্রহ করে আবার চেষ্টা করুন।' },
      { status: 400 }
    );
  }
}
