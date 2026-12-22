'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Grid } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ProductVisual } from './ProductVisual';
import { CategoryLogo } from './CategoryLogo';
import { ProductCartControl } from './ProductCartControl';
import { ProductQuickViewModal } from './ProductQuickViewModal';
import { HorizontalScroller } from './HorizontalScroller';
import { EASE_EDITORIAL, FadeInView, SPRING_SNAPPY, VIEWPORT_ONCE } from './MotionPrimitives';
import {
  filterAndSortProducts,
  formatCurrency,
  getDiscountPercent,
  toBanglaDigits,
} from '@/lib/commerce';

export function CategoryPageClient({
  category,
  initialProducts,
  allCategories,
  settings,
  initialSubId = null,
}) {
  const currency = settings?.currency_symbol || '৳';
  const subcategories = Array.isArray(category?.subcategories) ? category.subcategories : [];

  const [selectedSubId, setSelectedSubId] = useState(() => {
    const num = Number(initialSubId);
    if (!Number.isInteger(num) || num <= 0) return null;
    return subcategories.some((s) => Number(s.id) === num) ? num : null;
  });
  const [quickViewProduct, setQuickViewProduct] = useState(null);

  const filteredProducts = useMemo(
    () =>
      filterAndSortProducts(initialProducts, {
        categoryId: category?.id,
        subcategoryId: selectedSubId,
        sort: 'featured',
        includeInactive: false,
      }),
    [initialProducts, category?.id, selectedSubId]
  );

  const countBySubId = useMemo(() => {
    const map = new Map();
    for (const p of initialProducts) {
      if (p.subcategory_id) {
        const key = Number(p.subcategory_id);
        map.set(key, (map.get(key) || 0) + 1);
      }
    }
    return map;
  }, [initialProducts]);

  const fallbackImageBySubId = useMemo(() => {
    const map = new Map();
    for (const p of initialProducts) {
      const subKey = Number(p?.subcategory_id);
      if (subKey && !map.has(subKey) && typeof p?.image_url === 'string' && p.image_url.trim()) {
        map.set(subKey, p.image_url.trim());
      }
    }
    return map;
  }, [initialProducts]);

  const categoryLogoUrl = typeof category?.logo_url === 'string' ? category.logo_url.trim() : '';

  const categoryCoverImage = useMemo(() => {
    if (categoryLogoUrl) {
      return categoryLogoUrl;
    }
    const withImg = initialProducts.find(
      (p) => typeof p?.image_url === 'string' && p.image_url.trim()
    );
    return withImg ? withImg.image_url.trim() : '';
  }, [categoryLogoUrl, initialProducts]);

  return (
    <main>
      <section className="category-hero-band">
        <motion.div
          className="container"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
        >
          <nav className="breadcrumb" aria-label="ব্রেডক্রাম্ব">
            <Link href="/">হোম</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <Link href="/#categories">ক্যাটাগরি</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <span>{category.name}</span>
          </nav>

          <div className="category-hero-row">
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.42, ease: EASE_EDITORIAL }}
            >
              <CategoryLogo
                icon={category.logo_icon || 'Package'}
                logoUrl={category.logo_url || ''}
                name={category.name}
                size="lg"
                active
              />
            </motion.div>
            <div>
              <h1 className="category-hero-title">{category.name}</h1>
              <p className="section-meta">
                {category.description || 'এই ক্যাটাগরির সকল পণ্য ও সাব-ক্যাটাগরি সংগ্রহ।'}
              </p>
            </div>
          </div>
        </motion.div>
      </section>

      <section className="catalog-section is-category-view">
        <div className="container">
          <div className="section-header-row">
            <div>
              <h2 className="section-title">সাব-ক্যাটাগরি অনুযায়ী দেখুন</h2>
              <p className="section-meta tabular">
                মোট {toBanglaDigits(filteredProducts.length)}টি পণ্য পাওয়া গেছে
              </p>
            </div>
          </div>

          <HorizontalScroller
            className="category-square-grid is-subcategory-grid is-slider"
            role="tablist"
            ariaLabel="সাব-ক্যাটাগরি ফিল্টার"
          >
            <motion.button
              type="button"
              role="tab"
              aria-selected={selectedSubId === null}
              className={`category-square-card is-selectable is-subcategory-card ${
                selectedSubId === null ? 'is-active' : ''
              }`}
              whileTap={{ scale: 0.97 }}
              transition={SPRING_SNAPPY}
              onClick={() => setSelectedSubId(null)}
            >
              <div className="category-square-media">
                {categoryCoverImage ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={categoryCoverImage}
                      alt={`সকল ${category.name}`}
                      className="category-square-img"
                      loading="lazy"
                      draggable={false}
                      referrerPolicy="no-referrer"
                    />
                  </>
                ) : (
                  <div className="category-square-fallback">
                    <Grid size={20} aria-hidden="true" />
                  </div>
                )}
              </div>
              <span className="category-square-name">সকল {category.name}</span>
              <span className="category-square-count tabular">
                {toBanglaDigits(initialProducts.length)}টি
              </span>
            </motion.button>

            {subcategories.map((sub) => {
              const isActive = selectedSubId === Number(sub.id);
              const count = countBySubId.get(Number(sub.id)) || 0;
              const subImg =
                (typeof sub.logo_url === 'string' && sub.logo_url.trim()) ||
                fallbackImageBySubId.get(Number(sub.id)) ||
                '';

              return (
                <motion.button
                  key={sub.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`category-square-card is-selectable is-subcategory-card ${
                    isActive ? 'is-active' : ''
                  }`}
                  whileTap={{ scale: 0.97 }}
                  transition={SPRING_SNAPPY}
                  onClick={() => setSelectedSubId(Number(sub.id))}
                >
                  <div className="category-square-media">
                    {subImg ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={subImg}
                          alt={sub.name}
                          className="category-square-img"
                          loading="lazy"
                          draggable={false}
                          referrerPolicy="no-referrer"
                        />
                      </>
                    ) : (
                      <div className="category-square-fallback">
                        <CategoryLogo
                          icon={sub.logo_icon || 'Tag'}
                          logoUrl=""
                          name={sub.name}
                          size="sm"
                          active={isActive}
                        />
                      </div>
                    )}
                  </div>
                  <span className="category-square-name">{sub.name}</span>
                  <span className="category-square-count tabular">
                    {toBanglaDigits(count)}টি
                  </span>
                </motion.button>
              );
            })}
          </HorizontalScroller>

          <AnimatePresence mode="wait">
            {filteredProducts.length === 0 ? (
              <motion.div
                key="empty-cat"
                className="empty-state"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
              >
                <h3 className="empty-state-title">এই ফিল্টারে কোনো পণ্য পাওয়া যায়নি</h3>
                <p className="empty-state-text">
                  অন্য সাব-ক্যাটাগরি নির্বাচন করে আবার চেষ্টা করুন।
                </p>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setSelectedSubId(null);
                  }}
                >
                  সকল পণ্য দেখুন
                </button>
              </motion.div>
            ) : (
              <motion.div
                key={`sub-${selectedSubId ?? 'all'}`}
                className="product-grid"
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
              >
                <AnimatePresence mode="popLayout">
                  {filteredProducts.map((product, index) => {
                    const outOfStock = Number(product.stock) <= 0;
                    const lowStock = !outOfStock && Number(product.stock) <= 5;

                    return (
                      <motion.article
                        key={product.id}
                        layout
                        className="product-card"
                        initial={{ opacity: 0, y: 16 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        viewport={VIEWPORT_ONCE}
                        transition={{
                          duration: 0.36,
                          delay: Math.min(index * 0.03, 0.24),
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
                          {getDiscountPercent(product.price, product.compare_at_price) > 0 && (
                            <span className="product-discount-badge tabular">
                              -{toBanglaDigits(getDiscountPercent(product.price, product.compare_at_price))}% ছাড়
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
                                {getDiscountPercent(product.price, product.compare_at_price) > 0 && (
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
          </AnimatePresence>

          {allCategories.length > 1 && (
            <section className="related-section">
              <FadeInView className="section-header-row">
                <h2 className="section-title">অন্যান্য ক্যাটাগরি সমূহ</h2>
              </FadeInView>
              <HorizontalScroller className="category-square-grid is-slider">
                {allCategories
                  .filter((c) => Number(c.id) !== Number(category.id))
                  .map((cat, index) => {
                    const otherImg = typeof cat.logo_url === 'string' ? cat.logo_url.trim() : '';
                    return (
                      <motion.div
                        key={cat.id}
                        className="category-square-card"
                        initial={{ opacity: 0, y: 14 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={VIEWPORT_ONCE}
                        transition={{
                          duration: 0.36,
                          delay: Math.min(index * 0.04, 0.28),
                          ease: EASE_EDITORIAL,
                        }}
                      >
                        <Link
                          href={`/categories/${encodeURIComponent(cat.slug)}`}
                          style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%' }}
                          draggable={false}
                        >
                          <div className="category-square-media">
                            {otherImg ? (
                              <>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={otherImg}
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
                                  size="md"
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
            </section>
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
