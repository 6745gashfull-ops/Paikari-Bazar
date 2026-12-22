'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight, Minus, Plus, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCart } from './CartContext';
import { formatCurrency, toBanglaDigits } from '@/lib/commerce';
import { ProductVisual } from './ProductVisual';

export function CartDrawer({ settings }) {
  const { items, summary, isDrawerOpen, closeDrawer, setQuantity, removeItem } = useCart();
  const currency = settings?.currency_symbol || '৳';
  const deliveryCharge = Math.max(0, Number(settings?.delivery_charge) || 0);
  const grandTotal = summary.subtotal + deliveryCharge;

  useEffect(() => {
    if (!isDrawerOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDrawerOpen, closeDrawer]);

  return (
    <AnimatePresence>
      {isDrawerOpen && (
        <motion.div
          className="drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDrawer();
          }}
          role="dialog"
          aria-modal="true"
          aria-label="শপিং ব্যাগ"
        >
          <motion.aside
            className="drawer-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="drawer-header">
              <h2 className="drawer-title tabular">
                শপিং ব্যাগ ({toBanglaDigits(summary.itemCount)})
              </h2>
              <button
                type="button"
                className="drawer-close-btn"
                onClick={closeDrawer}
                aria-label="ব্যাগ বন্ধ করুন"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            <div className="drawer-body">
              {items.length === 0 ? (
                <div className="empty-state">
                  <h3 className="empty-state-title">আপনার ব্যাগ খালি</h3>
                  <p className="empty-state-text">
                    পছন্দের পণ্য ব্যাগে যোগ করে সরাসরি ক্যাশ অন ডেলিভারিতে অর্ডার করুন।
                  </p>
                  <button type="button" className="btn btn-outline btn-sm" onClick={closeDrawer}>
                    কেনাকাটা চালিয়ে যান
                  </button>
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {items.map((item) => (
                    <motion.div
                      className="cart-item-row"
                      key={item.id}
                      layout
                      initial={{ opacity: 0, x: 18 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -24, height: 0, marginBottom: 0, paddingTop: 0, paddingBottom: 0, overflow: 'hidden' }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <div className="cart-item-thumb">
                        <ProductVisual product={item} sizes="80px" compact />
                      </div>
                      <div className="cart-item-info">
                        <div className="cart-item-top">
                          <p className="cart-item-name">{item.name}</p>
                          <button
                            type="button"
                            className="cart-remove-icon-btn"
                            onClick={() => removeItem(item.id)}
                            aria-label={`${item.name} মুছুন`}
                            title="মুছুন"
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                        <span className="product-stock-note cart-unit-price tabular">
                          প্রতিটি {formatCurrency(item.price, currency)}
                        </span>
                        <div className="cart-item-actions">
                          <div className="qty-stepper">
                            <button
                              type="button"
                              className="qty-btn"
                              onClick={() => setQuantity(item.id, item.quantity - 1)}
                              aria-label={`${item.name} এর পরিমাণ কমান`}
                            >
                              <Minus size={11} aria-hidden="true" />
                            </button>
                            <span className="qty-value tabular">{toBanglaDigits(item.quantity)}</span>
                            <button
                              type="button"
                              className="qty-btn"
                              onClick={() => setQuantity(item.id, item.quantity + 1)}
                              disabled={item.quantity >= item.stock}
                              aria-label={`${item.name} এর পরিমাণ বাড়ান`}
                            >
                              <Plus size={11} aria-hidden="true" />
                            </button>
                          </div>
                          <span className="cart-item-price cart-item-total tabular">
                            {formatCurrency(item.price * item.quantity, currency)}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
                )}
            </div>

            {items.length > 0 && (
              <div className="drawer-footer">
                <div className="summary-row">
                  <span>উপমোট</span>
                  <span className="tabular">{formatCurrency(summary.subtotal, currency)}</span>
                </div>
                <div className="summary-row">
                  <span>ডেলিভারি চার্জ</span>
                  <span className="tabular">
                    {deliveryCharge === 0
                      ? 'ফ্রি'
                      : formatCurrency(deliveryCharge, currency)}
                  </span>
                </div>
                <div className="summary-row is-total">
                  <span>সর্বমোট (ক্যাশ অন ডেলিভারি)</span>
                  <motion.span
                    key={grandTotal}
                    className="tabular"
                    initial={{ scale: 1.08, opacity: 0.7 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                  >
                    {formatCurrency(grandTotal, currency)}
                  </motion.span>
                </div>
                <Link
                  href="/checkout"
                  className="btn btn-primary btn-full drawer-checkout-btn"
                  onClick={closeDrawer}
                >
                  <span>চেকআউটে এগিয়ে যান</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
