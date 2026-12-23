'use client';

import { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import { motion } from 'motion/react';
import { EASE_EDITORIAL } from './MotionPrimitives';
import { ShimmerImage } from './ShimmerImage';
import {
  ORDER_STATUS_LABELS,
  formatCurrency,
  isSafeImageUrl,
  toBanglaDigits,
} from '@/lib/commerce';

function formatInvoiceDate(isoString) {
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

export function AdminInvoiceModal({ order, settings, currencySymbol = '৳', onClose }) {
  useEffect(() => {
    function handleKey(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  if (!order) return null;

  const siteName = settings?.site_name || 'পাইকারি বাজার';
  const logoUrl =
    settings?.logo_url && isSafeImageUrl(settings.logo_url) ? settings.logo_url.trim() : '';
  const contactPhone = settings?.contact_phone || '০১৭০০-০০০০০০';
  const contactAddress =
    settings?.contact_address || 'চকবাজার ও গুলশান ডিস্ট্রিবিউশন সেন্টার, ঢাকা';

  return (
    <motion.div
      className="modal-overlay invoice-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`অর্ডার ${order.order_number} চালান`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        className="modal-card invoice-modal-card"
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.98 }}
        transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
      >
        <div className="modal-header no-print">
          <h2 className="panel-heading" style={{ fontSize: '18px', margin: 0 }}>
            অর্ডার চালান — #{order.order_number}
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => window.print()}
            >
              <Printer size={15} aria-hidden="true" />
              <span>প্রিন্ট করুন</span>
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              aria-label="চালান বন্ধ করুন"
              onClick={onClose}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <article className="invoice-sheet" id="printable-invoice">
          <header className="invoice-sheet-header">
            <div>
              <div className="invoice-brand-row">
                {logoUrl ? (
                  <ShimmerImage
                    src={logoUrl}
                    alt={siteName}
                    className="invoice-logo-full"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <h1 className="invoice-brand">{siteName}</h1>
                )}
              </div>
              <p className="invoice-meta-line">{contactAddress}</p>
              <p className="invoice-meta-line tabular">ফোন: {contactPhone}</p>
            </div>
            <div className="invoice-title-block">
              <p className="invoice-label">বিক্রয় চালান (COD)</p>
              <p className="invoice-number tabular">#{order.order_number}</p>
              <p className="invoice-meta-line">তারিখ: {formatInvoiceDate(order.created_at)}</p>
              <p className="invoice-meta-line">
                অবস্থা: <strong>{ORDER_STATUS_LABELS[order.status] || order.status}</strong>
              </p>
            </div>
          </header>

          <section className="invoice-customer-grid">
            <div>
              <p className="invoice-section-label">গ্রাহকের তথ্য</p>
              <p className="invoice-customer-name">{order.customer_name}</p>
              <p className="invoice-meta-line tabular">মোবাইল: {order.customer_phone}</p>
              <p className="invoice-meta-line">{order.delivery_address}</p>
            </div>
            <div className="invoice-right-meta">
              <p className="invoice-section-label">পেমেন্ট বিবরণ</p>
              <p className="invoice-meta-line">পদ্ধতি: ক্যাশ অন ডেলিভারি</p>
              {order.referral_number && (
                <p className="invoice-meta-line tabular">
                  রেফারেল: {toBanglaDigits(order.referral_number)}
                </p>
              )}
              {order.order_notes && (
                <p className="invoice-meta-line">নোট: {order.order_notes}</p>
              )}
              {order.courier_note && (
                <p className="invoice-meta-line">কুরিয়ার তথ্য: {order.courier_note}</p>
              )}
            </div>
          </section>

          <table className="invoice-table">
            <thead>
              <tr>
                <th>#</th>
                <th>পণ্যের বিবরণ</th>
                <th className="is-right">একক মূল্য</th>
                <th className="is-right">পরিমাণ</th>
                <th className="is-right">মোট</th>
              </tr>
            </thead>
            <tbody>
              {(order.items || []).map((item, idx) => (
                <tr key={item.id || `${item.product_id}-${idx}`}>
                  <td className="tabular">{toBanglaDigits(idx + 1)}</td>
                  <td>{item.product_name}</td>
                  <td className="is-right tabular">
                    {formatCurrency(item.unit_price, currencySymbol)}
                  </td>
                  <td className="is-right tabular">{toBanglaDigits(item.quantity)}</td>
                  <td className="is-right tabular" style={{ fontWeight: 600 }}>
                    {formatCurrency(item.line_total, currencySymbol)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="invoice-totals">
            <div className="summary-row">
              <span>পণ্যের উপমোট</span>
              <span className="tabular">{formatCurrency(order.subtotal, currencySymbol)}</span>
            </div>
            {Number(order.discount_amount || 0) > 0 && (
              <div className="summary-row">
                <span>
                  ছাড় {order.coupon_code ? `(${order.coupon_code})` : ''}
                </span>
                <span className="tabular">
                  -{formatCurrency(order.discount_amount, currencySymbol)}
                </span>
              </div>
            )}
            <div className="summary-row">
              <span>ডেলিভারি চার্জ</span>
              <span className="tabular">
                {Number(order.delivery_charge || 0) === 0
                  ? 'ফ্রি'
                  : formatCurrency(order.delivery_charge, currencySymbol)}
              </span>
            </div>
            <div className="summary-row is-total">
              <span>সর্বমোট প্রদেয় (COD)</span>
              <span className="tabular">{formatCurrency(order.total, currencySymbol)}</span>
            </div>
          </div>

          <footer className="invoice-sheet-footer">
            <p style={{ margin: 0 }}>
              {siteName}-এর সাথে কেনাকাটা করার জন্য আন্তরিক ধন্যবাদ। পণ্য হাতে পেয়ে যাচাই করে টাকা পরিশোধ করুন।
            </p>
          </footer>
        </article>
      </motion.div>
    </motion.div>
  );
}
