'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronRight, MessageCircle, Search, Share2, Wallet } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { EASE_EDITORIAL, STAGGER_CONTAINER, STAGGER_ITEM } from './MotionPrimitives';
import { OPEN_SOCIAL_FLOAT_EVENT } from './WhatsAppFloat';
import {
  ORDER_STATUS_LABELS,
  formatCurrency,
  roundMoney,
  toBanglaDigits,
  validateReferralCheckPayload,
} from '@/lib/commerce';

function formatBanglaDate(isoString) {
  if (!isoString) return '—';
  try {
    return new Intl.DateTimeFormat('bn-BD', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(isoString));
  } catch {
    return toBanglaDigits(String(isoString).slice(0, 10));
  }
}

export function ReferralCheckClient({ settings }) {
  const [referralNumber, setReferralNumber] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const currency = settings?.currency_symbol || '৳';

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg('');
    const check = validateReferralCheckPayload({ referral_number: referralNumber });
    if (!check.valid) {
      setFieldError(check.errors.referral_number || 'সঠিক মোবাইল নম্বর লিখুন।');
      setResult(null);
      return;
    }

    setFieldError('');
    setLoading(true);
    try {
      const res = await fetch('/api/referrals/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ referral_number: referralNumber }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || 'তথ্য পাওয়া যায়নি।');
        setResult(null);
        return;
      }
      setResult(data);
    } catch {
      setErrorMsg('নেটওয়ার্ক সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  const partner = result?.partner;
  const rule = result?.rule;

  return (
    <main className="checkout-section">
      <div className="container utility-page-container">
        <nav className="breadcrumb" aria-label="ব্রেডক্রাম্ব">
          <Link href="/">হোম</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span>রেফারেল ব্যালেন্স চেক</span>
        </nav>

        <motion.section
          className="panel-card utility-lookup-card"
          aria-labelledby="ref-check-heading"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: EASE_EDITORIAL }}
        >
          <div>
            <p className="hero-kicker" style={{ margin: '0 0 6px 0' }}>
              রেফারেল পার্টনার পোর্টাল
            </p>
            <h1 id="ref-check-heading" className="panel-heading">
              আপনার রেফারেল কমিশন চেক করুন
            </h1>
            <p className="panel-subheading">
              ক্রেতারা চেকআউট করার সময় আপনার যে মোবাইল নম্বরটি রেফারেল হিসেবে ব্যবহার করেছেন, সেটি
              দিয়ে আপনার অর্ডার সংখ্যা, প্রাপ্য কমিশন ও পরিশোধের ইতিহাস দেখুন।
            </p>
            <p style={{ margin: '10px 0 0 0', fontSize: '13.5px' }}>
              <Link
                href="/offers-guide"
                style={{ color: 'var(--accent)', fontWeight: 700, textDecoration: 'underline' }}
              >
                রেফার ও কুপন সিস্টেম কীভাবে কাজ করে? বিস্তারিত দেখুন →
              </Link>
            </p>
          </div>

          <AnimatePresence initial={false}>
            {errorMsg && (
              <motion.div
                className="alert-box is-error"
                role="alert"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                {errorMsg}
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit} className="utility-lookup-form is-single" noValidate>
            <div className="field-group">
              <label htmlFor="check_referral_number" className="field-label">
                আপনার রেফারেল মোবাইল নম্বর *
              </label>
              <input
                id="check_referral_number"
                type="tel"
                inputMode="numeric"
                maxLength={15}
                className={`field-input tabular ${fieldError ? 'is-error' : ''}`}
                value={referralNumber}
                onChange={(e) => setReferralNumber(e.target.value)}
                placeholder="যেমন: 01712345678"
                autoComplete="tel"
              />
              {fieldError && <span className="field-error">{fieldError}</span>}
            </div>

            <button type="submit" className="btn btn-primary utility-submit-btn" disabled={loading}>
              <Search size={15} aria-hidden="true" />
              <span>{loading ? 'যাচাই হচ্ছে...' : 'ব্যালেন্স দেখুন'}</span>
            </button>
          </form>
        </motion.section>

        <AnimatePresence mode="wait">
          {partner && rule && (
            <motion.div
              key={partner.referral_number}
              style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.34, ease: EASE_EDITORIAL }}
            >
              <div className="referral-rule-banner">
                <Share2 size={16} aria-hidden="true" />
                <span className="tabular">
                  বর্তমান কমিশন হার: প্রতি {formatCurrency(rule.order_amount, currency)} অর্ডারে{' '}
                  {formatCurrency(rule.commission, currency)} কমিশন (শুধুমাত্র ডেলিভারি সম্পন্ন অর্ডারে যুক্ত হয়)
                </span>
              </div>

              <motion.div
                className="kpi-grid"
                variants={STAGGER_CONTAINER}
                initial="hidden"
                animate="show"
              >
                <motion.div variants={STAGGER_ITEM} className="kpi-card">
                  <p className="kpi-label">রেফারেল অর্ডার</p>
                  <p className="kpi-value tabular">{toBanglaDigits(partner.order_count)}টি</p>
                  <p className="kpi-sub tabular">
                    পেন্ডিং: {toBanglaDigits(partner.pending_order_count ?? 0)}টি · ডেলিভারি সম্পন্ন:{' '}
                    {toBanglaDigits(partner.delivered_order_count ?? 0)}টি
                  </p>
                </motion.div>
                <motion.div variants={STAGGER_ITEM} className="kpi-card">
                  <p className="kpi-label">হিসাবযোগ্য অর্ডার মূল্য</p>
                  <p className="kpi-value tabular">
                    {formatCurrency(partner.remaining_order_value, currency)}
                  </p>
                  <p className="kpi-sub">শুধু ডেলিভারি সম্পন্ন অর্ডার (চার্জ বাদে)</p>
                </motion.div>
                <motion.div variants={STAGGER_ITEM} className="kpi-card">
                  <p className="kpi-label">বর্তমান প্রাপ্য কমিশন</p>
                  <p className="kpi-value tabular" style={{ color: 'var(--accent)' }}>
                    {formatCurrency(partner.payable_commission, currency)}
                  </p>
                  <p className="kpi-sub">পরিশোধের অপেক্ষায়</p>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      marginTop: '10px',
                      paddingTop: '10px',
                      borderTop: '1px solid var(--border-subtle)',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '12px',
                        color: 'var(--ink-secondary)',
                        lineHeight: 1.4,
                      }}
                    >
                      কমিশনের টাকা পেতে যোগাযোগ করুন
                    </span>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ padding: '6px 10px', fontSize: '12px', whiteSpace: 'nowrap' }}
                      onClick={() => window.dispatchEvent(new CustomEvent(OPEN_SOCIAL_FLOAT_EVENT))}
                    >
                      <MessageCircle size={13} aria-hidden="true" />
                      <span>যোগাযোগ</span>
                    </button>
                  </div>
                </motion.div>
                <motion.div variants={STAGGER_ITEM} className="kpi-card">
                  <p className="kpi-label">মোট পরিশোধিত</p>
                  <p className="kpi-value tabular">
                    {formatCurrency(partner.paid_commission, currency)}
                  </p>
                  <p className="kpi-sub">পূর্বে পাঠানো কমিশন</p>
                </motion.div>
              </motion.div>

            {partner.order_count === 0 && partner.payouts.length === 0 ? (
              <div className="empty-state">
                <Wallet
                  size={30}
                  color="var(--ink-muted)"
                  style={{ margin: '0 auto 10px auto' }}
                  aria-hidden="true"
                />
                <h2 className="empty-state-title">এই নম্বরে এখনো কোনো রেফারেল অর্ডার নেই</h2>
                <p className="empty-state-text">
                  আপনার নম্বর ({toBanglaDigits(partner.referral_number)}) দিয়ে কেউ অর্ডার সম্পন্ন
                  করলে সাথে সাথে এখানে হিসাব দেখতে পাবেন।
                </p>
              </div>
            ) : (
              <div className="admin-split-grid">
                <section className="data-section">
                  <div className="data-section-header">
                    <h2 className="data-section-title tabular">
                      রেফারেল অর্ডার তালিকা ({toBanglaDigits(partner.orders.length)}টি)
                    </h2>
                    <span className="section-meta tabular">
                      পেন্ডিং: {toBanglaDigits(partner.pending_order_count ?? 0)}টি · ডেলিভারি সম্পন্ন:{' '}
                      {toBanglaDigits(partner.delivered_order_count ?? 0)}টি
                    </span>
                  </div>
                  <div className="table-scroll">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>তারিখ</th>
                          <th>অবস্থা</th>
                          <th className="is-right">পণ্যের মূল্য</th>
                          <th className="is-right">কমিশন</th>
                        </tr>
                      </thead>
                      <tbody>
                        {partner.orders.length === 0 ? (
                          <tr>
                            <td colSpan={4} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                              কোনো অর্ডার নেই।
                            </td>
                          </tr>
                        ) : (
                          partner.orders.map((ord) => {
                            const safeRuleOrder = Math.max(1, roundMoney(Number(rule.order_amount) || 100));
                            const safeRuleComm = Math.max(0, roundMoney(Number(rule.commission) || 0));
                            const productVal = Math.max(0, roundMoney(Number(ord.product_value) || 0));
                            const ordCommission =
                              safeRuleComm > 0
                                ? roundMoney((productVal * safeRuleComm) / safeRuleOrder)
                                : 0;
                            const isDelivered = ord.status === 'delivered';

                            return (
                              <tr key={ord.order_number}>
                                <td>{formatBanglaDate(ord.created_at)}</td>
                                <td>
                                  <span className={`status-text status-${ord.status}`}>
                                    {ORDER_STATUS_LABELS[ord.status] || ord.status}
                                  </span>
                                  <div className="table-sub-note">
                                    {isDelivered
                                      ? 'কমিশনে যুক্ত হয়েছে'
                                      : 'ডেলিভারি হলে কমিশন যোগ হবে'}
                                  </div>
                                </td>
                                <td className="is-right tabular" style={{ fontWeight: 600 }}>
                                  {formatCurrency(ord.product_value, currency)}
                                </td>
                                <td className="is-right tabular">
                                  <span
                                    style={{
                                      fontWeight: 700,
                                      color: isDelivered ? 'var(--accent)' : 'var(--ink-muted)',
                                    }}
                                  >
                                    {formatCurrency(ordCommission, currency)}
                                  </span>
                                  <div className="table-sub-note">
                                    {isDelivered ? 'অর্জিত' : 'সম্ভাব্য'}
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="data-section">
                  <div className="data-section-header">
                    <h2 className="data-section-title tabular">
                      কমিশন পরিশোধের ইতিহাস ({toBanglaDigits(partner.payouts.length)}টি)
                    </h2>
                  </div>
                  <div className="table-scroll">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>তারিখ</th>
                          <th>মাধ্যম</th>
                          <th className="is-right">পরিশোধিত</th>
                        </tr>
                      </thead>
                      <tbody>
                        {partner.payouts.length === 0 ? (
                          <tr>
                            <td colSpan={3} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                              এখনো কোনো পেমেন্ট রেকর্ড নেই।
                            </td>
                          </tr>
                        ) : (
                          partner.payouts.map((pay) => (
                            <tr key={pay.id}>
                              <td>{formatBanglaDate(pay.created_at)}</td>
                              <td>{pay.payment_method}</td>
                              <td className="is-right tabular" style={{ fontWeight: 600 }}>
                                {formatCurrency(pay.amount, currency)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
