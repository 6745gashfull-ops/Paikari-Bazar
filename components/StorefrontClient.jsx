'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { ProductVisual } from './ProductVisual';
import { CategoryLogo } from './CategoryLogo';
import { HeroSlider } from './HeroSlider';
import { FlashSaleBanner } from './FlashSaleBanner';
import { ProductCartControl } from './ProductCartControl';
import { ProductQuickViewModal } from './ProductQuickViewModal';
import { TestimonialsCarousel } from './TestimonialsCarousel';
import { HorizontalScroller } from './HorizontalScroller';
import {
  EASE_EDITORIAL,
  FadeInView,
  SPRING_SNAPPY,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
  VIEWPORT_ONCE,
} from './MotionPrimitives';
import {
  filterAndSortProducts,
  formatCurrency,
  getDiscountPercent,
  toBanglaDigits,
} from '@/lib/commerce';

export function StorefrontClient({
  initialProducts,
  categories,
  settings,
  heroSlides = [],
  featuredReviews = [],
}) {
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [quickViewProduct, setQuickViewProduct] = useState(null);

  const currency = settings?.currency_symbol || '৳';

  const fallbackImageByCatId = useMemo(() => {
    const map = new Map();
    for (const p of initialProducts) {
      const catKey = Number(p?.category_id);
      if (catKey && !map.has(catKey) && typeof p?.image_url === 'string' && p.image_url.trim()) {
        map.set(catKey, p.image_url.trim());
      }
    }
    return map;
  }, [initialProducts]);

  const filteredProducts = useMemo(
    () =>
      filterAndSortProducts(initialProducts, {
        categoryId: selectedCategoryId,
        sort: 'featured',
        includeInactive: false,
      }),
    [initialProducts, selectedCategoryId]
  );

  return (
    <main>
      <section className="hero-section">
        <FlashSaleBanner settings={settings} />
        <HeroSlider slides={heroSlides} />
      </section>

      <section id="categories" className="categories-section">
        <div className="container">
          <FadeInView className="section-header-row">
            <div>
              <h2 className="section-title">ক্যাটাগরি সমূহ</h2>
              <p className="section-meta">
                যেকোনো ক্যাটাগরিতে ক্লিক করে সাব-ক্যাটাগরি অনুযায়ী পণ্য দেখুন
              </p>
            </div>
          </FadeInView>

          <HorizontalScroller className="category-square-grid is-slider">
            {categories.map((cat, idx) => {
              const cardImg =
                (typeof cat.logo_url === 'string' && cat.logo_url.trim()) ||
                fallbackImageByCatId.get(Number(cat.id)) ||
                '';

              return (
                <motion.div
                  key={cat.id}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={VIEWPORT_ONCE}
                  transition={{
                    duration: 0.36,
                    delay: Math.min(idx * 0.045, 0.25),
                    ease: EASE_EDITORIAL,
                  }}
                  className="category-square-card"
                >
                  <Link
                    href={`/categories/${encodeURIComponent(cat.slug)}`}
                    style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%' }}
                    draggable={false}
                  >
                    <div className="category-square-media">
                      {cardImg ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={cardImg}
                            alt={cat.name}
                            className="category-square-img"
                            loading="lazy"
                            draggable={false}
                            referrerPolicy="no-referrer"
                          />
                        </>
                      ) : (
                        <div className="category-square-fallback">
                          <CategoryLogo
                            icon={cat.logo_icon || 'Package'}
                            logoUrl=""
                            name={cat.name}
                            size="lg"
                          />
                        </div>
                      )}
                    </div>
                    <span className="category-square-name">{cat.name}</span>
                  </Link>
                </motion.div>
              );
            })}
          </HorizontalScroller>
        </div>
      </section>

      <section id="catalog" className="catalog-section">
        <div className="container">
          <FadeInView className="section-header-row">
            <div>
              <h2 className="section-title">জনপ্রিয় পণ্যসমূহ</h2>
              <p className="section-meta tabular">
                মোট {toBanglaDigits(filteredProducts.length)}টি পণ্য পাওয়া গেছে
              </p>
            </div>
          </FadeInView>

          <div className="catalog-toolbar">
            <HorizontalScroller
              className="category-tabs is-slider"
              role="tablist"
              ariaLabel="ক্যাটাগরি ফিল্টার"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedCategoryId === null}
                className={`category-tab ${selectedCategoryId === null ? 'is-active' : ''}`}
                onClick={() => setSelectedCategoryId(null)}
              >
                {selectedCategoryId === null && (
                  <motion.span
                    layoutId="home-cat-tab-indicator"
                    className="category-tab-indicator"
                    transition={SPRING_SNAPPY}
                  />
                )}
                <span className="category-tab-label">সকল পণ্য</span>
              </button>
              {categories.map((cat) => {
                const isActive = selectedCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`category-tab ${isActive ? 'is-active' : ''}`}
                    onClick={() => setSelectedCategoryId(cat.id)}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="home-cat-tab-indicator"
                        className="category-tab-indicator"
                        transition={SPRING_SNAPPY}
                      />
                    )}
                    <span className="category-tab-label">{cat.name}</span>
                  </button>
                );
              })}
            </HorizontalScroller>
          </div>

          {filteredProducts.length === 0 ? (
            <motion.div
              className="empty-state"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
            >
              <h3 className="empty-state-title">কোনো পণ্য পাওয়া যায়নি</h3>
              <p className="empty-state-text">
                আপনার ক্যাটাগরি ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।
              </p>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setSelectedCategoryId(null);
                }}
              >
                সকল ফিল্টার রিসেট করুন
              </button>
            </motion.div>
          ) : (
            <motion.div className="product-grid" layout>
              <AnimatePresence mode="popLayout">
                {filteredProducts.map((product, idx) => {
                  const outOfStock = Number(product.stock) <= 0;
                  const lowStock = !outOfStock && Number(product.stock) <= 5;
                  const discountPct = getDiscountPercent(product.price, product.compare_at_price);

                  return (
                    <motion.article
                      key={product.id}
                      layout
                      className="product-card"
                      initial={{ opacity: 0, y: 16, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{
                        duration: 0.34,
                        delay: Math.min(idx * 0.03, 0.18),
                        ease: EASE_EDITORIAL,
                      }}
                    >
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
                          <Link href={`/products/${product.id}`}>{product.name}</Link>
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
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
      </section>

      <TestimonialsCarousel reviews={featuredReviews} />

      <section className="info-strip-section">
        <motion.div
          className="container info-strip-grid"
          variants={STAGGER_CONTAINER}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT_ONCE}
        >
          <motion.div variants={STAGGER_ITEM}>
            <div className="info-strip-index">০১</div>
            <h3 className="info-strip-heading">সহজ গেস্ট অর্ডার</h3>
            <p className="info-strip-body">
              কোনো অ্যাকাউন্ট তৈরি বা পাসওয়ার্ডের ঝামেলা নেই। পণ্য ব্যাগে নিন, নাম ও ঠিকানা দিন এবং
              অর্ডার নিশ্চিত করুন।
            </p>
          </motion.div>
          <motion.div variants={STAGGER_ITEM}>
            <div className="info-strip-index">০২</div>
            <h3 className="info-strip-heading">ক্যাশ অন ডেলিভারি</h3>
            <p className="info-strip-body">
              আগে কোনো অগ্রিম পেমেন্ট প্রয়োজন নেই। পণ্য হাতে পেয়ে যাচাই করে ডেলিভারি ম্যানের কাছে
              নগদ মূল্য পরিশোধ করুন।
            </p>
          </motion.div>
          <motion.div variants={STAGGER_ITEM}>
            <div className="info-strip-index">০৩</div>
            <h3 className="info-strip-heading">দ্রুত ও নিরাপদ ডেলিভারি</h3>
            <p className="info-strip-body">
              {settings?.delivery_note ||
                'ঢাকার ভিতরে ২৪–৪৮ ঘণ্টা ও ঢাকার বাইরে ৩–৫ কার্যদিবসে ডেলিভারি।'}
            </p>
          </motion.div>
        </motion.div>
      </section>

      <ProductQuickViewModal
        product={quickViewProduct}
        currency={currency}
        onClose={() => setQuickViewProduct(null)}
      />
    </main>
  );
}
