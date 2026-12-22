'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { ArrowUpRight, PackageCheck, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ProductVisual } from './ProductVisual';
import { ProductCartControl } from './ProductCartControl';
import { EASE_EDITORIAL, SPRING_SNAPPY } from './MotionPrimitives';
import { formatCurrency, getDiscountPercent, toBanglaDigits } from '@/lib/commerce';

export function ProductQuickViewModal({ product, currency = '৳', onClose }) {
  useEffect(() => {
    if (!product) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(e) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [product, onClose]);

  const maxStock = Math.max(0, Number(product?.stock) || 0);
  const outOfStock = maxStock <= 0;
  const lowStock = !outOfStock && maxStock <= 5;
  const discountPct = product ? getDiscountPercent(product.price, product.compare_at_price) : 0;
  const summaryText = product
    ? String(product.short_description || product.description || '').trim()
    : '';

  return (
    <AnimatePresence>
      {product && (
        <motion.div
          className="quick-view-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-view-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
        >
          <motion.div
            className="quick-view-dialog"
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="quick-view-close"
              onClick={onClose}
              aria-label="কুইক ভিউ বন্ধ করুন"
            >
              <X size={18} aria-hidden="true" />
            </button>

            <div className="quick-view-grid">
              <div className="quick-view-media">
                <ProductVisual
                  product={product}
                  sizes="(max-width: 720px) 92vw, 420px"
                  priority
                />
                {discountPct > 0 && (
                  <span className="product-discount-badge tabular">
                    -{toBanglaDigits(discountPct)}% ছাড়
                  </span>
                )}
              </div>

              <div className="quick-view-body">
                <div className="product-meta-line">
                  <span>{product.category_name || 'পাইকারি বাজার'}</span>
                  {product.subcategory_name && (
                    <>
                      <span>/</span>
                      <span>{product.subcategory_name}</span>
                    </>
                  )}
                </div>

                <h2 id="quick-view-title" className="quick-view-title">
                  <Link
                    href={`/products/${encodeURIComponent(String(product.slug || product.id))}`}
                    onClick={onClose}
                  >
                    {product.name}
                  </Link>
                </h2>

                <div className="quick-view-price-row">
                  <span className="quick-view-price tabular">
                    {formatCurrency(product.price, currency)}
                  </span>
                  {discountPct > 0 && (
                    <span className="pdp-compare-price tabular">
                      {formatCurrency(product.compare_at_price, currency)}
                    </span>
                  )}
                  <span
                    className={`pdp-stock-pill tabular ${
                      outOfStock ? 'is-out' : lowStock ? 'is-low' : ''
                    }`}
                  >
                    <PackageCheck size={13} aria-hidden="true" />
                    <span>
                      {outOfStock ? 'স্টক শেষ' : `স্টক: ${toBanglaDigits(maxStock)}টি`}
                    </span>
                  </span>
                </div>

                {summaryText && (
                  <p className="quick-view-desc">{summaryText}</p>
                )}

                <div className="quick-view-actions">
                  <div className="quick-view-cart-wrap">
                    <ProductCartControl product={product} />
                  </div>
                  <motion.div whileTap={{ scale: 0.97 }} transition={SPRING_SNAPPY}>
                    <Link
                      href={`/products/${encodeURIComponent(String(product.slug || product.id))}`}
                      className="btn btn-primary quick-view-detail-btn"
                      onClick={onClose}
                    >
                      <span>বিস্তারিত দেখুন</span>
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </Link>
                  </motion.div>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
