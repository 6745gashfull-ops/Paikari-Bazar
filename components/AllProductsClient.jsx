'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, RotateCcw, ShoppingBag, SlidersHorizontal } from 'lucide-react';
import { motion } from 'motion/react';
import { ProductVisual } from './ProductVisual';
import { ProductCartControl } from './ProductCartControl';
import { ProductQuickViewModal } from './ProductQuickViewModal';
import { HorizontalScroller } from './HorizontalScroller';
import { EASE_EDITORIAL } from './MotionPrimitives';
import {
  filterProductsByPriceRange,
  formatCurrency,
  getDiscountPercent,
  parsePriceFilterInput,
  toBanglaDigits,
} from '@/lib/commerce';

const PRICE_PRESETS = [
  { id: 'all', label: 'সব দাম', min: '', max: '' },
  { id: 'under-500', label: '৳৫০০-এর নিচে', min: '', max: '500' },
  { id: '500-1000', label: '৳৫০০ – ৳১,০০০', min: '500', max: '1000' },
  { id: '1000-2000', label: '৳১,০০০ – ৳২,০০০', min: '1000', max: '2000' },
  { id: 'above-2000', label: '৳২,০০০+', min: '2000', max: '' },
];

export function AllProductsClient({ initialProducts = [], settings }) {
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [quickViewProduct, setQuickViewProduct] = useState(null);

  const currency = settings?.currency_symbol || '৳';

  const hasActiveFilter =
    parsePriceFilterInput(minPrice) !== null || parsePriceFilterInput(maxPrice) !== null;

  const filteredProducts = useMemo(
    () => filterProductsByPriceRange(initialProducts, { minPrice, maxPrice }),
    [initialProducts, minPrice, maxPrice]
  );

  function handleReset() {
    setMinPrice('');
    setMaxPrice('');
  }

  function handlePreset(preset) {
    setMinPrice(preset.min);
    setMaxPrice(preset.max);
  }

  return (
    <main>
      <section className="category-hero-band">
        <motion.div
          className="container"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.34, ease: EASE_EDITORIAL }}
        >
          <nav className="breadcrumb" aria-label="ব্রেডক্রাম্ব">
            <Link href="/">হোম</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <span>সকল পণ্য</span>
          </nav>

          <div className="category-hero-row">
            <div className="category-logo-frame is-lg is-active" aria-hidden="true">
              <ShoppingBag size={28} />
            </div>
            <div>
              <h1 className="category-hero-title">সকল পণ্য</h1>
              <p className="section-meta tabular">
                সব ক্যাটাগরি ও সাব-ক্যাটাগরির মোট {toBanglaDigits(initialProducts.length)}টি পণ্য এক জায়গায়
              </p>
            </div>
          </div>
        </motion.div>
      </section>

      <section className="catalog-section is-category-view">
        <div className="container">
          <div className="price-filter-panel" aria-label="দাম অনুযায়ী ফিল্টার">
            <div className="price-filter-head">
              <div className="price-filter-title-row">
                <SlidersHorizontal size={16} aria-hidden="true" />
                <span>দাম অনুযায়ী ফিল্টার</span>
              </div>
              <p className="section-meta tabular price-filter-count">
                মোট {toBanglaDigits(filteredProducts.length)}টি পণ্য দেখানো হচ্ছে
              </p>
            </div>

            <HorizontalScroller
              className="price-filter-presets is-slider"
              role="group"
              ariaLabel="দ্রুত দামের সীমা"
            >
              {PRICE_PRESETS.map((preset) => {
                const isActive =
                  String(minPrice).trim() === preset.min &&
                  String(maxPrice).trim() === preset.max;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isActive}
                    className={`price-preset-chip ${isActive ? 'is-active' : ''}`}
                    onClick={() => handlePreset(preset)}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </HorizontalScroller>

            <div className="price-filter-inputs">
              <label className="price-input-group">
                <span>সর্বনিম্ন ({currency})</span>
                <input
                  type="text"
                  inputMode="numeric"
                  className="input price-range-input tabular"
                  placeholder="০"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                />
              </label>

              <span className="price-range-dash" aria-hidden="true">
                —
              </span>

              <label className="price-input-group">
                <span>সর্বোচ্চ ({currency})</span>
                <input
                  type="text"
                  inputMode="numeric"
                  className="input price-range-input tabular"
                  placeholder="সীমাহীন"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                />
              </label>

              {hasActiveFilter && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm price-reset-btn"
                  onClick={handleReset}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>রিসেট</span>
                </button>
              )}
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="empty-state">
              <h2 className="empty-state-title">
                {initialProducts.length === 0
                  ? 'এখনো কোনো পণ্য যুক্ত করা হয়নি'
                  : 'এই দামের সীমায় কোনো পণ্য পাওয়া যায়নি'}
              </h2>
              <p className="empty-state-text">
                {initialProducts.length === 0
                  ? 'খুব শীঘ্রই নতুন পণ্য যুক্ত করা হবে।'
                  : 'সর্বনিম্ন বা সর্বোচ্চ দামের পরিমাণ পরিবর্তন করে আবার চেষ্টা করুন।'}
              </p>
              {hasActiveFilter ? (
                <button type="button" className="btn btn-outline" onClick={handleReset}>
                  সব দাম দেখুন
                </button>
              ) : (
                <Link href="/" className="btn btn-outline">
                  হোম পেজে ফিরে যান
                </Link>
              )}
            </div>
          ) : (
            <div className="product-grid">
              {filteredProducts.map((product) => {
                const outOfStock = Number(product.stock) <= 0;
                const lowStock = !outOfStock && Number(product.stock) <= 5;
                const productHref = `/products/${encodeURIComponent(
                  String(product.slug || product.id)
                )}`;
                const discountPct = getDiscountPercent(
                  product.price,
                  product.compare_at_price
                );

                return (
                  <article key={product.id} className="product-card">
                    <button
                      type="button"
                      className="product-card-media-link product-card-media-btn"
                      aria-label={`${product.name} — কুইক ভিউ দেখুন`}
                      onClick={() => setQuickViewProduct(product)}
                    >
                      <ProductVisual
                        product={product}
                        sizes="(max-width: 720px) 50vw, (max-width: 1360px) 25vw, 20vw"
                      />
                      {discountPct > 0 && (
                        <span className="product-discount-badge tabular">
                          -{toBanglaDigits(discountPct)}% ছাড়
                        </span>
                      )}
                    </button>

                    <div className="product-card-body">
                      <h3 className="product-card-title">
                        <Link href={productHref}>{product.name}</Link>
                      </h3>

                      <div className="product-card-footer">
                        <div className="product-price-block">
                          <div className="product-price-row">
                            <span className="product-price tabular">
                              {formatCurrency(product.price, currency)}
                            </span>
                            {discountPct > 0 && (
                              <span className="product-compare-price tabular">
                                {formatCurrency(product.compare_at_price, currency)}
                              </span>
                            )}
                          </div>
                          <span
                            className={`product-stock-note tabular ${
                              outOfStock ? 'is-out' : lowStock ? 'is-low' : ''
                            }`}
                          >
                            {outOfStock ? (
                              'স্টক শেষ'
                            ) : (
                              <>
                                <span className="label-desktop">
                                  স্টকে আছে: {toBanglaDigits(product.stock)}টি
                                </span>
                                <span className="label-mobile">
                                  স্টক: {toBanglaDigits(product.stock)}
                                </span>
                              </>
                            )}
                          </span>
                        </div>

                        <ProductCartControl product={product} />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <ProductQuickViewModal
        product={quickViewProduct}
        currency={currency}
        onClose={() => setQuickViewProduct(null)}
      />
    </main>
  );
}
