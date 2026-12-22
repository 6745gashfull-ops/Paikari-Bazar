'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, ChevronRight, ShoppingBag, Tag, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCart } from './CartContext';
import { ProductVisual } from './ProductVisual';
import { EASE_EDITORIAL, SPRING_SNAPPY } from './MotionPrimitives';
import {
  formatCurrency,
  normalizeCouponPhone,
  toBanglaDigits,
  validateCheckoutPayload,
} from '@/lib/commerce';

export function CheckoutClient({ settings }) {
  const { items, hydrated, summary, clearCart, syncCatalog } = useCart();
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [referralNumber, setReferralNumber] = useState('');

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [deliveryChargeOverride, setDeliveryChargeOverride] = useState(null);

  const currency = settings?.currency_symbol || '৳';
  const defaultDeliveryCharge = Math.max(0, Number(settings?.delivery_charge) || 0);
  const activeDeliveryCharge =
    deliveryChargeOverride !== null ? deliveryChargeOverride : defaultDeliveryCharge;
  const discountAmount = appliedCoupon ? Math.min(summary.subtotal, Number(appliedCoupon.discount_amount) || 0) : 0;
  const grandTotal = Math.max(0, summary.subtotal - discountAmount + activeDeliveryCharge);

  useEffect(() => {
    if (!hydrated || receipt) return;
    let active = true;
    fetch('/api/products', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.products)) {
          syncCatalog(data.products);
        }
      })
      .catch(() => {
        // Ignore silent sync error
      });
    return () => {
      active = false;
    };
  }, [hydrated, receipt, syncCatalog]);

  async function handleApplyCoupon() {
    setCouponError('');
    const cleanPhone = normalizeCouponPhone(customerPhone);
    if (!cleanPhone) {
      setAppliedCoupon(null);
      setCouponError('কুপন প্রয়োগ করতে প্রথমে সঠিক ১১ ডিজিটের মোবাইল নম্বর লিখুন।');
      setFieldErrors((prev) => ({
        ...prev,
        customer_phone: 'কুপন প্রয়োগ করতে প্রথমে সঠিক ১১ ডিজিটের মোবাইল নম্বর লিখুন।',
      }));
      if (typeof document !== 'undefined') {
        const phoneInput = document.getElementById('customer_phone');
        if (phoneInput) phoneInput.focus();
      }
      return;
    }
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponError('একটি কুপন কোড লিখুন।');
      return;
    }
    setCouponLoading(true);
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          phone: cleanPhone,
          items: items.map((item) => ({
            product_id: item.id,
            quantity: item.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAppliedCoupon(null);
        setCouponError(data?.error || 'কুপন কোডটি সঠিক নয়।');
        return;
      }
      setAppliedCoupon({ ...data.coupon, phone: data.coupon.phone || cleanPhone });
      setCouponInput(data.coupon.code);
    } catch {
      setCouponError('নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setCouponLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError('');

    const payload = {
      customer_name: customerName,
      customer_phone: customerPhone,
      delivery_address: deliveryAddress,
      order_notes: orderNotes,
      referral_number: referralNumber,
      coupon_code: appliedCoupon ? appliedCoupon.code : '',
      expected_delivery_charge: activeDeliveryCharge,
      items: items.map((item) => ({
        product_id: item.id,
        quantity: item.quantity,
        expected_price: item.price,
      })),
    };

    const check = validateCheckoutPayload(payload);
    if (!check.valid) {
      setFieldErrors(check.errors);
      const firstErrKey = ['customer_name', 'customer_phone', 'delivery_address', 'referral_number'].find(
        (key) => check.errors[key]
      );
      if (firstErrKey) {
        setSubmitError(check.errors[firstErrKey]);
        const targetEl = document.getElementById(firstErrKey);
        if (targetEl && typeof targetEl.focus === 'function') {
          targetEl.focus();
        }
      }
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409 && data?.priceChanged) {
          if (Array.isArray(data.updatedProducts)) {
            syncCatalog(data.updatedProducts);
          }
          if (data.updatedDeliveryCharge !== undefined) {
            setDeliveryChargeOverride(Math.max(0, Number(data.updatedDeliveryCharge) || 0));
          }
        }
        if (data?.errors && typeof data.errors === 'object') {
          setFieldErrors(data.errors);
        }
        setSubmitError(data?.error || 'অর্ডার জমা দেওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
        setSubmitting(false);
        return;
      }

      setReceipt(data.order);
      clearCart();
      setAppliedCoupon(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setSubmitError('নেটওয়ার্ক সমস্যা হয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।');
    } finally {
      setSubmitting(false);
    }
  }

  if (receipt) {
    return (
      <main className="checkout-section">
        <div className="container">
          <motion.div
            className="receipt-card"
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.44, ease: EASE_EDITORIAL }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
              <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ ...SPRING_SNAPPY, delay: 0.12 }}
              >
                <CheckCircle2 size={28} color="var(--accent)" aria-hidden="true" />
              </motion.div>
              <div>
                <p className="hero-kicker" style={{ margin: 0 }}>
                  অর্ডার সফলভাবে গ্রহণ করা হয়েছে
                </p>
                <h1 className="panel-heading" style={{ fontSize: '26px', margin: 0 }}>
                  অর্ডার #{receipt.order_number} নিশ্চিত হয়েছে
                </h1>
              </div>
            </div>

            <p className="panel-subheading" style={{ marginTop: '8px' }}>
              ধন্যবাদ, {receipt.customer_name}! আমাদের প্রতিনিধি শীঘ্রই আপনার মোবাইল নম্বরে যোগাযোগ
              করে ডেলিভারি নিশ্চিত করবেন। পণ্য হাতে পেয়ে টাকা পরিশোধ করবেন।
            </p>

            <div className="receipt-meta-grid">
              <div>
                <span className="pdp-spec-label">গ্রাহকের নাম</span>
                <span className="pdp-spec-value">{receipt.customer_name}</span>
              </div>
              <div>
                <span className="pdp-spec-label">মোবাইল নম্বর</span>
                <span className="pdp-spec-value tabular">{receipt.customer_phone}</span>
              </div>
              <div>
                <span className="pdp-spec-label">ডেলিভারি ঠিকানা</span>
                <span className="pdp-spec-value">{receipt.delivery_address}</span>
              </div>
              {receipt.referral_number && (
                <div>
                  <span className="pdp-spec-label">রেফারেল নম্বর</span>
                  <span className="pdp-spec-value tabular">
                    {toBanglaDigits(receipt.referral_number)}
                  </span>
                </div>
              )}
            </div>

            {receipt.order_notes && (
              <div className="cod-note-box" style={{ marginBottom: '18px' }}>
                <strong>অর্ডার নোট:</strong> {receipt.order_notes}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '18px' }}>
              {(receipt.items || []).map((item) => (
                <div key={item.id || item.product_id} className="summary-row">
                  <span>
                    {item.product_name} × {toBanglaDigits(item.quantity)}
                  </span>
                  <span className="tabular">{formatCurrency(item.line_total, currency)}</span>
                </div>
              ))}
              {Number(receipt.discount_amount || 0) > 0 && (
                <div className="summary-row">
                  <span>কুপন ছাড় {receipt.coupon_code ? `(${receipt.coupon_code})` : ''}</span>
                  <span className="tabular" style={{ color: 'var(--accent)' }}>
                    -{formatCurrency(receipt.discount_amount, currency)}
                  </span>
                </div>
              )}
              <div className="summary-row">
                <span>ডেলিভারি চার্জ</span>
                <span className="tabular">
                  {Number(receipt.delivery_charge || 0) === 0
                    ? 'ফ্রি'
                    : formatCurrency(receipt.delivery_charge, currency)}
                </span>
              </div>
              <div className="summary-row is-total">
                <span>মোট প্রদেয় মূল্য (ক্যাশ অন ডেলিভারি)</span>
                <span className="tabular">{formatCurrency(receipt.total, currency)}</span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <Link href="/" className="btn btn-primary">
                আরও কেনাকাটা করুন
              </Link>
              <Link href="/track-order" className="btn btn-outline">
                অর্ডার ট্র্যাক করুন
              </Link>
              <Link href="/#categories" className="btn btn-outline">
                ক্যাটাগরি সমূহ দেখুন
              </Link>
            </div>
          </motion.div>
        </div>
      </main>
    );
  }

  return (
    <main className="checkout-section">
      <div className="container">
        <nav className="breadcrumb" aria-label="ব্রেডক্রাম্ব">
          <Link href="/">হোম</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span>চেকআউট</span>
        </nav>

        {!hydrated ? (
          <div className="empty-state">
            <p className="empty-state-text" style={{ margin: 0 }}>
              ব্যাগের তথ্য লোড হচ্ছে...
            </p>
          </div>
        ) : items.length === 0 ? (
          <motion.div
            className="empty-state"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, ease: EASE_EDITORIAL }}
          >
            <ShoppingBag
              size={34}
              color="var(--ink-muted)"
              style={{ margin: '0 auto 12px auto' }}
              aria-hidden="true"
            />
            <h1 className="empty-state-title">আপনার ব্যাগ বর্তমানে খালি</h1>
            <p className="empty-state-text">
              অর্ডার সম্পন্ন করতে প্রথমে আমাদের সংগ্রহ থেকে পছন্দসই পণ্য ব্যাগে যোগ করুন।
            </p>
            <Link href="/" className="btn btn-primary">
              পণ্য দেখতে ফিরে যান
            </Link>
          </motion.div>
        ) : (
          <div className="checkout-grid">
            <motion.section
              className="panel-card"
              aria-labelledby="checkout-form-heading"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE_EDITORIAL }}
            >
              <div>
                <h1 id="checkout-form-heading" className="panel-heading">
                  ডেলিভারি তথ্য দিন
                </h1>
                <p className="panel-subheading">
                  কোনো অ্যাকাউন্ট তৈরি করতে হবে না। নিচের তথ্য পূরণ করে সরাসরি অর্ডার নিশ্চিত করুন।
                </p>
              </div>

              <AnimatePresence initial={false}>
                {submitError && (
                  <motion.div
                    className="alert-box is-error"
                    role="alert"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    {submitError}
                  </motion.div>
                )}
              </AnimatePresence>

              <form id="checkout-form" onSubmit={handleSubmit} className="form-grid" noValidate>
                <div className="field-group">
                  <label htmlFor="customer_name" className="field-label">
                    আপনার পূর্ণ নাম *
                  </label>
                  <input
                    id="customer_name"
                    type="text"
                    className={`field-input ${fieldErrors.customer_name ? 'is-error' : ''}`}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="যেমন: মো. রাশেদ হাসান"
                    autoComplete="name"
                  />
                  {fieldErrors.customer_name && (
                    <span className="field-error">{fieldErrors.customer_name}</span>
                  )}
                </div>

                <div className="field-group">
                  <label htmlFor="customer_phone" className="field-label">
                    মোবাইল নম্বর *
                  </label>
                  <input
                    id="customer_phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={15}
                    className={`field-input tabular ${fieldErrors.customer_phone ? 'is-error' : ''}`}
                    value={customerPhone}
                    onChange={(e) => {
                      const nextPhone = e.target.value;
                      setCustomerPhone(nextPhone);
                      if (fieldErrors.customer_phone || fieldErrors.referral_number) {
                        setFieldErrors((prev) => {
                          const copy = { ...prev };
                          delete copy.customer_phone;
                          delete copy.referral_number;
                          return copy;
                        });
                      }
                      if (
                        appliedCoupon &&
                        normalizeCouponPhone(nextPhone) !== appliedCoupon.phone
                      ) {
                        setAppliedCoupon(null);
                        setCouponError(
                          'মোবাইল নম্বর পরিবর্তনের কারণে কুপন সরিয়ে নেওয়া হয়েছে। আবার প্রয়োগ করুন।'
                        );
                      }
                    }}
                    placeholder="যেমন: 01712345678"
                    autoComplete="tel"
                  />
                  {fieldErrors.customer_phone && (
                    <span className="field-error">{fieldErrors.customer_phone}</span>
                  )}
                </div>

                <div className="field-group">
                  <label htmlFor="delivery_address" className="field-label">
                    সম্পূর্ণ ডেলিভারি ঠিকানা *
                  </label>
                  <textarea
                    id="delivery_address"
                    className={`field-textarea ${fieldErrors.delivery_address ? 'is-error' : ''}`}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="আপনার ডেলিভারি ঠিকানা লিখুন"
                    autoComplete="street-address"
                  />
                  {fieldErrors.delivery_address && (
                    <span className="field-error">{fieldErrors.delivery_address}</span>
                  )}
                </div>

                <div className="field-group">
                  <label htmlFor="referral_number" className="field-label">
                    রেফারেল নম্বর <span className="field-optional">(ঐচ্ছিক)</span>
                  </label>
                  <input
                    id="referral_number"
                    type="tel"
                    inputMode="numeric"
                    maxLength={15}
                    className={`field-input tabular ${fieldErrors.referral_number ? 'is-error' : ''}`}
                    value={referralNumber}
                    onChange={(e) => {
                      setReferralNumber(e.target.value);
                      if (fieldErrors.referral_number) {
                        setFieldErrors((prev) => {
                          const copy = { ...prev };
                          delete copy.referral_number;
                          return copy;
                        });
                      }
                    }}
                    placeholder="যেমন: 01712345678 (যদি কেউ রেফার করে থাকেন)"
                  />
                  {fieldErrors.referral_number && (
                    <span className="field-error">{fieldErrors.referral_number}</span>
                  )}
                </div>

                <div className="field-group">
                  <label htmlFor="order_notes" className="field-label">
                    অর্ডার নোট <span className="field-optional">(ঐচ্ছিক)</span>
                  </label>
                  <textarea
                    id="order_notes"
                    className="field-textarea"
                    style={{ minHeight: '72px' }}
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="ডেলিভারির সময় বা বিশেষ কোনো নির্দেশনা থাকলে লিখুন"
                  />
                  {fieldErrors.order_notes && (
                    <span className="field-error">{fieldErrors.order_notes}</span>
                  )}
                </div>

                <Link
                  href="/"
                  className="btn btn-ghost btn-sm"
                  style={{ alignSelf: 'flex-start', paddingLeft: 0 }}
                >
                  <ArrowLeft size={14} aria-hidden="true" />
                  <span>কেনাকাটা চালিয়ে যান</span>
                </Link>
              </form>
            </motion.section>

            <motion.aside
              className="panel-card"
              aria-labelledby="order-summary-heading"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.08, ease: EASE_EDITORIAL }}
            >
              <h2 id="order-summary-heading" className="panel-heading" style={{ fontSize: '20px' }}>
                অর্ডারের সারসংক্ষেপ ({toBanglaDigits(summary.itemCount)}টি পণ্য)
              </h2>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {items.map((item) => (
                  <div key={item.id} className="cart-item-row">
                    <div className="cart-item-thumb">
                      <ProductVisual product={item} compact sizes="78px" />
                    </div>
                    <div className="cart-item-info">
                      <div className="cart-item-top">
                        <p className="cart-item-name">{item.name}</p>
                        <span className="cart-item-price tabular">
                          {formatCurrency(item.price * item.quantity, currency)}
                        </span>
                      </div>
                      <span className="product-stock-note tabular">
                        পরিমাণ: {toBanglaDigits(item.quantity)} ×{' '}
                        {formatCurrency(item.price, currency)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="coupon-apply-box">
                <label htmlFor="checkout_coupon" className="field-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Tag size={14} aria-hidden="true" />
                  <span>কুপন কোড (যদি থাকে)</span>
                </label>
                <div className="coupon-input-row">
                  <input
                    id="checkout_coupon"
                    type="text"
                    className="field-input"
                    value={couponInput}
                    disabled={Boolean(appliedCoupon) || couponLoading}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="যেমন: SAVE10"
                  />
                  {appliedCoupon ? (
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponInput('');
                        setCouponError('');
                      }}
                    >
                      <X size={15} aria-hidden="true" />
                      <span>সরান</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-outline"
                      disabled={couponLoading}
                      onClick={handleApplyCoupon}
                    >
                      {couponLoading ? 'যাচাই...' : 'প্রয়োগ'}
                    </button>
                  )}
                </div>
                {couponError && <span className="field-error">{couponError}</span>}
                {appliedCoupon && (
                  <span style={{ fontSize: '12.5px', color: 'var(--accent)', fontWeight: 600 }}>
                    কুপন &ldquo;{appliedCoupon.code}&rdquo; প্রয়োগ হয়েছে — ছাড়{' '}
                    {formatCurrency(discountAmount, currency)}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div className="summary-row">
                  <span>পণ্যের মোট দাম</span>
                  <span className="tabular">{formatCurrency(summary.subtotal, currency)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="summary-row">
                    <span>কুপন ছাড় ({appliedCoupon?.code})</span>
                    <span className="tabular" style={{ color: 'var(--accent)' }}>
                      -{formatCurrency(discountAmount, currency)}
                    </span>
                  </div>
                )}
                <div className="summary-row">
                  <span>ডেলিভারি চার্জ</span>
                  <span className="tabular">
                    {activeDeliveryCharge === 0
                      ? 'ফ্রি'
                      : formatCurrency(activeDeliveryCharge, currency)}
                  </span>
                </div>
                <div className="summary-row is-total">
                  <span>সর্বমোট প্রদেয়</span>
                  <span className="tabular">{formatCurrency(grandTotal, currency)}</span>
                </div>
              </div>

              <button
                type="submit"
                form="checkout-form"
                className="btn btn-primary btn-full checkout-submit-btn"
                disabled={submitting}
              >
                {submitting
                  ? 'অর্ডার জমা হচ্ছে...'
                  : `অর্ডার নিশ্চিত করুন — ${formatCurrency(grandTotal, currency)}`}
              </button>
            </motion.aside>
          </div>
        )}
      </div>
    </main>
  );
}
