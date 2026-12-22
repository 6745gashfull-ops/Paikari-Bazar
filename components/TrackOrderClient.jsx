'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Package,
  Search,
  Truck,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { EASE_EDITORIAL, SPRING_SNAPPY, VIEWPORT_ONCE } from './MotionPrimitives';
import {
  ORDER_STATUS_LABELS,
  formatCurrency,
  toBanglaDigits,
  validateOrderTrackPayload,
} from '@/lib/commerce';

const TRACK_STEPS = [
  { key: 'pending', label: 'অর্ডার গ্রহণ', icon: Clock },
  { key: 'confirmed', label: 'নিশ্চিত হয়েছে', icon: CheckCircle2 },
  { key: 'shipped', label: 'ডেলিভারির পথে', icon: Truck },
  { key: 'delivered', label: 'ডেলিভারি সম্পন্ন', icon: Package },
];

function formatBanglaDateTime(isoString) {
  if (!isoString) return '—';
  try {
    return new Intl.DateTimeFormat('bn-BD', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(new Date(isoString));
  } catch {
    return toBanglaDigits(String(isoString).slice(0, 10));
  }
}

export function TrackOrderClient({ settings }) {
  const [customerPhone, setCustomerPhone] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState([]);
  const [searchedPhone, setSearchedPhone] = useState('');

  const currency = settings?.currency_symbol || '৳';

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg('');
    const check = validateOrderTrackPayload({
      customer_phone: customerPhone,
    });
    if (!check.valid) {
      setFieldErrors(check.errors);
      setOrders([]);
      setSearchedPhone('');
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_phone: customerPhone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data?.errors && typeof data.errors === 'object') {
          setFieldErrors(data.errors);
        }
        setOrders([]);
        setSearchedPhone('');
        setErrorMsg(data?.error || 'এই নম্বরে কোনো অর্ডার খুঁজে পাওয়া যায়নি।');
        return;
      }
      setOrders(Array.isArray(data.orders) ? data.orders : []);
      setSearchedPhone(customerPhone.trim());
    } catch {
      setOrders([]);
      setSearchedPhone('');
      setErrorMsg('নেটওয়ার্ক সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="checkout-section">
      <div className="container utility-page-container">
        <nav className="breadcrumb" aria-label="ব্রেডক্রাম্ব">
          <Link href="/">হোম</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span>অর্ডার ট্র্যাক করুন</span>
        </nav>

        <motion.section
          className="panel-card utility-lookup-card"
          aria-labelledby="track-heading"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: EASE_EDITORIAL }}
        >
          <div>
            <p className="hero-kicker" style={{ margin: '0 0 6px 0' }}>
              লাইভ ডেলিভারি স্ট্যাটাস
            </p>
            <h1 id="track-heading" className="panel-heading">
              আপনার অর্ডার ট্র্যাক করুন
            </h1>
            <p className="panel-subheading">
              শুধুমাত্র অর্ডার করার সময় ব্যবহৃত মোবাইল নম্বরটি লিখুন — আপনার সব অর্ডারের তালিকা ও বর্তমান অবস্থা একসাথে দেখতে পাবেন।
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

          <form
            onSubmit={handleSubmit}
            className="utility-lookup-form is-single"
            noValidate
          >
            <div className="field-group">
              <label htmlFor="track_customer_phone" className="field-label">
                মোবাইল নম্বর *
              </label>
              <input
                id="track_customer_phone"
                type="tel"
                inputMode="numeric"
                maxLength={15}
                className={`field-input tabular ${fieldErrors.customer_phone ? 'is-error' : ''}`}
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="যেমন: 01712345678"
                autoComplete="tel"
              />
              {fieldErrors.customer_phone && (
                <span className="field-error">{fieldErrors.customer_phone}</span>
              )}
            </div>

            <button type="submit" className="btn btn-primary utility-submit-btn" disabled={loading}>
              <Search size={15} aria-hidden="true" />
              <span>{loading ? 'খোঁজা হচ্ছে...' : 'অর্ডার খুঁজুন'}</span>
            </button>
          </form>
        </motion.section>

        <AnimatePresence mode="wait">
          {orders.length > 0 && (
            <motion.div
              key={searchedPhone}
              className="track-orders-list"
              aria-live="polite"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.32, ease: EASE_EDITORIAL }}
            >
              <div className="track-orders-summary">
                <h2 className="panel-heading" style={{ fontSize: '18px', margin: 0 }}>
                  পাওয়া গেছে {toBanglaDigits(orders.length)}টি অর্ডার
                </h2>
                {searchedPhone && (
                  <span className="section-meta tabular">নম্বর: {searchedPhone}</span>
                )}
              </div>

              {orders.map((order, orderIdx) => {
                const activeStepIdx = TRACK_STEPS.findIndex((s) => s.key === order.status);
                return (
                  <motion.section
                    key={order.id || order.order_number}
                    className="panel-card utility-result-card"
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={VIEWPORT_ONCE}
                    transition={{
                      duration: 0.38,
                      delay: Math.min(orderIdx * 0.06, 0.24),
                      ease: EASE_EDITORIAL,
                    }}
                  >
                    <div className="utility-result-header">
                    <div>
                      <p className="pdp-spec-label" style={{ margin: '0 0 2px 0' }}>
                        অর্ডার নম্বর
                      </p>
                      <h3 className="panel-heading tabular" style={{ fontSize: '21px', margin: 0 }}>
                        #{order.order_number}
                      </h3>
                      <p className="panel-subheading" style={{ marginTop: '4px' }}>
                        তারিখ: {formatBanglaDateTime(order.created_at)}
                      </p>
                    </div>
                    <span className={`status-text status-${order.status} utility-status-label`}>
                      {ORDER_STATUS_LABELS[order.status] || order.status}
                    </span>
                  </div>

                  {order.status === 'cancelled' ? (
                    <div
                      className="alert-box is-error"
                      style={{ display: 'flex', alignItems: 'center', gap: '10px' }}
                    >
                      <XCircle size={18} aria-hidden="true" />
                      <span>
                        এই অর্ডারটি বাতিল করা হয়েছে। কোনো প্রশ্ন থাকলে আমাদের হেল্পলাইনে যোগাযোগ করুন।
                      </span>
                    </div>
                  ) : (
                    <ol className="order-stepper" aria-label="অর্ডারের ধাপসমূহ">
                      {TRACK_STEPS.map((step, idx) => {
                        const Icon = step.icon;
                        const isDone = activeStepIdx >= idx;
                        const isCurrent = activeStepIdx === idx;
                        return (
                          <li
                            key={step.key}
                            className={`order-step ${isDone ? 'is-done' : ''} ${isCurrent ? 'is-current' : ''}`}
                          >
                            <motion.span
                              className="order-step-icon"
                              aria-hidden="true"
                              initial={{ scale: 0.8, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              transition={{ ...SPRING_SNAPPY, delay: idx * 0.08 }}
                            >
                              <Icon size={16} />
                            </motion.span>
                            <span className="order-step-label">{step.label}</span>
                          </li>
                        );
                      })}
                    </ol>
                  )}

                  <div className="receipt-meta-grid">
                    <div>
                      <span className="pdp-spec-label">গ্রাহকের নাম</span>
                      <span className="pdp-spec-value">{order.customer_name}</span>
                    </div>
                    <div>
                      <span className="pdp-spec-label">মোবাইল নম্বর</span>
                      <span className="pdp-spec-value tabular">{order.customer_phone}</span>
                    </div>
                    <div>
                      <span className="pdp-spec-label">ডেলিভারি ঠিকানা</span>
                      <span className="pdp-spec-value">{order.delivery_address}</span>
                    </div>
                  </div>

                  {order.courier_note && (
                    <div className="cod-note-box" style={{ marginBottom: '14px' }}>
                      <strong>কুরিয়ার ও ট্র্যাকিং তথ্য:</strong> {order.courier_note}
                    </div>
                  )}

                  <div className="utility-items-box">
                    <h4 className="settings-group-title" style={{ fontSize: '15px', marginBottom: '10px' }}>
                      অর্ডারকৃত পণ্যসমূহ
                    </h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {(order.items || []).map((item) => (
                        <div key={item.id || item.product_id} className="summary-row">
                          <span>
                            {item.product_name} × {toBanglaDigits(item.quantity)}
                          </span>
                          <span className="tabular">{formatCurrency(item.line_total, currency)}</span>
                        </div>
                      ))}
                      <div className="summary-row">
                        <span>উপমোট</span>
                        <span className="tabular">{formatCurrency(order.subtotal, currency)}</span>
                      </div>
                      {Number(order.discount_amount || 0) > 0 && (
                        <div className="summary-row">
                          <span>
                            কুপন ছাড় {order.coupon_code ? `(${order.coupon_code})` : ''}
                          </span>
                          <span className="tabular" style={{ color: 'var(--accent)' }}>
                            -{formatCurrency(order.discount_amount, currency)}
                          </span>
                        </div>
                      )}
                      <div className="summary-row">
                        <span>ডেলিভারি চার্জ</span>
                        <span className="tabular">
                          {Number(order.delivery_charge || 0) === 0
                            ? 'ফ্রি'
                            : formatCurrency(order.delivery_charge, currency)}
                        </span>
                      </div>
                      <div className="summary-row is-total">
                        <span>সর্বমোট প্রদেয়</span>
                        <span className="tabular">{formatCurrency(order.total, currency)}</span>
                      </div>
                    </div>
                  </div>
                  </motion.section>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
