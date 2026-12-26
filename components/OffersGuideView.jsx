import Link from 'next/link';
import {
  ArrowRight,
  BadgePercent,
  CheckCircle2,
  Gift,
  Share2,
  ShoppingBag,
  Tag,
  TicketPercent,
  Wallet,
} from 'lucide-react';
import { PrivacyPolicyContent } from './PrivacyPolicyContent';
import {
  applyReferralRatePlaceholder,
  formatReferralPercent,
} from '@/lib/commerce';

export function OffersGuideView({ settings, isPreview = false }) {
  const rateText = formatReferralPercent(
    settings?.referral_order_amount ?? 100,
    settings?.referral_commission ?? 20
  );

  const pageTitle = settings?.offers_guide_title || 'রেফার ও কুপন সিস্টেম গাইড';
  const pageSubtitle =
    settings?.offers_guide_subtitle ||
    'সহজেই বন্ধুদের রেফার করে শতাংশ (%) হারে কমিশন আয় করুন এবং কুপন কোডে সরাসরি % ছাড় উপভোগ করুন।';
  const referralTitle = settings?.offers_guide_referral_title || 'রেফারেল কমিশন সিস্টেম';
  const referralBody = applyReferralRatePlaceholder(
    settings?.offers_guide_referral_body || '',
    rateText
  );
  const couponTitle = settings?.offers_guide_coupon_title || 'কুপন ডিসকাউন্ট সিস্টেম';
  const couponBody = applyReferralRatePlaceholder(
    settings?.offers_guide_coupon_body || '',
    rateText
  );
  const note = settings?.offers_guide_note || '';

  return (
    <div className="offers-guide-shell">
      <header className="offers-guide-hero">
        <div className="offers-guide-hero-copy">
          <div className="offers-guide-kicker">
            <BadgePercent size={15} aria-hidden="true" />
            <span>শতাংশ (%) ভিত্তিক অফার ও আয়</span>
          </div>
          <h1 className="offers-guide-title">{pageTitle}</h1>
          {pageSubtitle && <p className="offers-guide-subtitle">{pageSubtitle}</p>}
        </div>

        <div className="offers-guide-stat-card" aria-label="বর্তমান রেফারেল কমিশন হার">
          <span className="offers-guide-stat-label">বর্তমান রেফারেল কমিশন</span>
          <strong className="offers-guide-stat-value tabular">{rateText}</strong>
          <span className="offers-guide-stat-meta">প্রতিটি সফল ডেলিভার্ড অর্ডারের মূল্যের ওপর</span>
        </div>
      </header>

      <div className="offers-guide-grid">
        <article className="offers-guide-card">
          <div className="offers-guide-card-head">
            <span className="offers-guide-card-icon is-referral" aria-hidden="true">
              <Share2 size={22} />
            </span>
            <div>
              <h2 className="offers-guide-card-title">{referralTitle}</h2>
              <p className="offers-guide-card-meta">
                সফল অর্ডারে <strong className="tabular">{rateText}</strong> কমিশন আপনার ব্যালেন্সে জমা
              </p>
            </div>
          </div>

          <ol className="offers-step-row" aria-label="রেফারেল ধাপসমূহ">
            <li className="offers-step-item">
              <span className="offers-step-icon" aria-hidden="true">
                <Gift size={16} />
              </span>
              <span>পণ্য শেয়ার করুন</span>
            </li>
            <li className="offers-step-item">
              <span className="offers-step-icon" aria-hidden="true">
                <CheckCircle2 size={16} />
              </span>
              <span>চেকআউটে আপনার নম্বর</span>
            </li>
            <li className="offers-step-item">
              <span className="offers-step-icon" aria-hidden="true">
                <Wallet size={16} />
              </span>
              <span className="tabular">{rateText} কমিশন জমা</span>
            </li>
          </ol>

          <div className="offers-guide-body">
            <PrivacyPolicyContent content={referralBody} />
          </div>

          {!isPreview && (
            <div className="offers-guide-card-actions">
              <Link href="/referral-check" className="btn btn-primary btn-sm">
                <span>রেফারেল ব্যালেন্স চেক করুন</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          )}
        </article>

        <article className="offers-guide-card">
          <div className="offers-guide-card-head">
            <span className="offers-guide-card-icon is-coupon" aria-hidden="true">
              <TicketPercent size={22} />
            </span>
            <div>
              <h2 className="offers-guide-card-title">{couponTitle}</h2>
              <p className="offers-guide-card-meta">
                চেকআউটে কুপন কোড প্রয়োগ করে সরাসরি <strong>% ছাড়</strong> নিন
              </p>
            </div>
          </div>

          <ol className="offers-step-row" aria-label="কুপন ব্যবহারের ধাপসমূহ">
            <li className="offers-step-item">
              <span className="offers-step-icon" aria-hidden="true">
                <Tag size={16} />
              </span>
              <span>কুপন কোড সংগ্রহ</span>
            </li>
            <li className="offers-step-item">
              <span className="offers-step-icon" aria-hidden="true">
                <ShoppingBag size={16} />
              </span>
              <span>চেকআউটে কোড বসান</span>
            </li>
            <li className="offers-step-item">
              <span className="offers-step-icon" aria-hidden="true">
                <BadgePercent size={16} />
              </span>
              <span>তাৎক্ষণিক % ছাড়</span>
            </li>
          </ol>

          <div className="offers-guide-body">
            <PrivacyPolicyContent content={couponBody} />
          </div>

          {!isPreview && (
            <div className="offers-guide-card-actions">
              <Link href="/products" className="btn btn-outline btn-sm">
                <span>সকল পণ্য দেখুন</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          )}
        </article>
      </div>

      {note && (
        <aside className="offers-guide-note" aria-label="গুরুত্বপূর্ণ তথ্য">
          <p>{note}</p>
        </aside>
      )}
    </div>
  );
}
