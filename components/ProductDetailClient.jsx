'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronRight,
  FileText,
  PackageCheck,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCart } from './CartContext';
import { ProductVisual } from './ProductVisual';
import { ProductCartControl } from './ProductCartControl';
import { ProductQuickViewModal } from './ProductQuickViewModal';
import { StarRating } from './StarRating';
import { ProductReviewsSection } from './ProductReviewsSection';
import { SocialIcon } from './SocialIcon';
import { EASE_EDITORIAL, FadeInView, SPRING_SNAPPY, VIEWPORT_ONCE } from './MotionPrimitives';
import {
  formatBanglaRating,
  formatCurrency,
  getDiscountPercent,
  isSafeImageUrl,
  SOCIAL_PLATFORM_MAP,
  toBanglaDigits,
} from '@/lib/commerce';

export function ProductDetailClient({
  product,
  relatedProducts,
  settings,
  socialLinks = [],
  initialReviews = [],
  initialReviewSummary = { count: 0, average: 0, distribution: [] },
}) {
  const { items } = useCart();
  const maxStock = Math.max(0, Number(product.stock) || 0);
  const [activeTab, setActiveTab] = useState('description');
  const [reviewSummary, setReviewSummary] = useState(initialReviewSummary);
  const [quickViewProduct, setQuickViewProduct] = useState(null);

  const shortDescription = String(product.short_description || '').trim();
  const fullDescription = String(product.description || '').trim();
  const belowPriceText = shortDescription || fullDescription;

  const currency = settings?.currency_symbol || '৳';
  const discountPct = getDiscountPercent(product.price, product.compare_at_price);
  const compareAt = Number(product.compare_at_price) || 0;
  const savingsAmount =
    discountPct > 0 && compareAt > Number(product.price)
      ? compareAt - Number(product.price)
      : 0;
  const outOfStock = maxStock === 0;
  const lowStock = !outOfStock && maxStock <= 5;
  const skuText = String(product.sku || '').trim();

  const cartItem = items.find((i) => Number(i.id) === Number(product.id));
  const bagQty = cartItem ? Number(cartItem.quantity) || 0 : 0;
  const bagLineTotal = bagQty * (Number(product.price) || 0);

  const activeSocials = Array.isArray(socialLinks)
    ? socialLinks.filter((s) => s && s.is_active !== false && s.url)
    : [];

  const productFacts = [];
  if (product.category_name) {
    productFacts.push({
      key: 'category',
      label: 'ক্যাটাগরি',
      value: (
        <>
          {product.category_slug ? (
            <Link
              href={`/categories/${encodeURIComponent(product.category_slug)}`}
              className="pdp-fact-link"
            >
              {product.category_name}
            </Link>
          ) : (
            <span>{product.category_name}</span>
          )}
          {product.subcategory_name ? (
            <span className="pdp-fact-sub"> · {product.subcategory_name}</span>
          ) : null}
        </>
      ),
    });
  }
  if (skuText) {
    productFacts.push({
      key: 'sku',
      label: 'পণ্য কোড',
      value: <span className="tabular">{skuText}</span>,
    });
  }
  if (savingsAmount > 0) {
    productFacts.push({
      key: 'savings',
      label: 'মূল্য ছাড়',
      value: (
        <span className="tabular">
          {toBanglaDigits(discountPct)}% ছাড়ে {formatCurrency(savingsAmount, currency)} সাশ্রয়
        </span>
      ),
      tone: 'is-accent',
    });
  }

  function handleOpenReviewsTab(e) {
    e.preventDefault();
    setActiveTab('reviews');
    const target = document.getElementById('product-details-tabs');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  return (
    <main className="pdp-section">
      <div className="container">
        <nav className="breadcrumb" aria-label="ব্রেডক্রাম্ব">
          <Link href="/">হোম</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <Link href="/#categories">ক্যাটাগরি</Link>
          {product.category_slug && (
            <>
              <ChevronRight size={14} aria-hidden="true" />
              <Link href={`/categories/${encodeURIComponent(product.category_slug)}`}>
                {product.category_name}
              </Link>
            </>
          )}
          <ChevronRight size={14} aria-hidden="true" />
          <span>{product.name}</span>
        </nav>

        <div className="pdp-grid">
          <motion.div
            className="pdp-media-frame"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: EASE_EDITORIAL }}
          >
            <ProductVisual
              product={product}
              priority
              sizes="(max-width: 1080px) 100vw, 56vw"
            />
          </motion.div>

          <motion.div
            className="pdp-purchase-module"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.08, ease: EASE_EDITORIAL }}
          >
            <div className="pdp-info-top">
              <div className="pdp-meta-line">
                {product.category_slug ? (
                  <Link
                    href={`/categories/${encodeURIComponent(product.category_slug)}`}
                    className="pdp-meta-link"
                  >
                    {product.category_name || 'পাইকারি বাজার'}
                  </Link>
                ) : (
                  <span>{product.category_name || 'পাইকারি বাজার'}</span>
                )}
                {product.subcategory_name && (
                  <>
                    <span className="pdp-meta-sep" aria-hidden="true">·</span>
                    <span>{product.subcategory_name}</span>
                  </>
                )}
              </div>

              <h1 className="pdp-title">{product.name}</h1>

              <a href="#reviews" className="pdp-rating-link" onClick={handleOpenReviewsTab}>
                <StarRating value={reviewSummary.average} size={15} />
                <span className="pdp-rating-text tabular">
                  {reviewSummary.count > 0
                    ? `${formatBanglaRating(reviewSummary.average)} · ${toBanglaDigits(reviewSummary.count)}টি রিভিউ`
                    : 'প্রথম রিভিউ দিন'}
                </span>
              </a>

              <div className="pdp-price-block">
                <div className="pdp-price-wrap">
                  <div className="pdp-price tabular">{formatCurrency(product.price, currency)}</div>
                  {discountPct > 0 && (
                    <>
                      <span className="pdp-compare-price tabular">
                        {formatCurrency(product.compare_at_price, currency)}
                      </span>
                      <span className="pdp-discount-text tabular">
                        -{toBanglaDigits(discountPct)}% ছাড়
                      </span>
                    </>
                  )}
                </div>

                <div
                  className={`pdp-stock-inline tabular ${
                    outOfStock ? 'is-out' : lowStock ? 'is-low' : ''
                  }`}
                >
                  <PackageCheck size={15} aria-hidden="true" />
                  <span>
                    {outOfStock ? 'স্টক শেষ' : `স্টকে আছে: ${toBanglaDigits(maxStock)}টি`}
                  </span>
                </div>
              </div>

              {belowPriceText && <p className="pdp-description">{belowPriceText}</p>}
            </div>

            {productFacts.length > 0 && (
              <div className="pdp-facts-block" aria-label="পণ্যের প্রয়োজনীয় তথ্য">
                <div className="pdp-facts-heading">পণ্যের প্রয়োজনীয় তথ্য</div>
                <dl className="pdp-facts-list">
                  {productFacts.map((fact) => (
                    <div key={fact.key} className="pdp-fact-row">
                      <dt className="pdp-fact-label">{fact.label}</dt>
                      <dd className={`pdp-fact-value ${fact.tone || ''}`}>{fact.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            <div className="pdp-action-zone">
              <div className="pdp-card-control-wrap">
                <ProductCartControl
                  product={product}
                  addLabel="ব্যাগে যোগ করুন"
                  mobileAddLabel="ব্যাগে যোগ করুন"
                />
              </div>

              {bagQty > 0 ? (
                <div className="pdp-in-bag-row">
                  <span className="pdp-in-bag-summary tabular">
                    ব্যাগে {toBanglaDigits(bagQty)}টি · মোট{' '}
                    <strong>{formatCurrency(bagLineTotal, currency)}</strong>
                  </span>
                  <Link href="/checkout" className="pdp-checkout-link">
                    <span>চেকআউট করুন</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              ) : (
                <p className="pdp-trust-line">
                  <ShieldCheck size={15} aria-hidden="true" />
                  <span>অ্যাকাউন্ট ছাড়াই সরাসরি অর্ডার — পণ্য হাতে পেয়ে মূল্য পরিশোধ</span>
                </p>
              )}
            </div>
          </motion.div>
        </div>

        <section
          id="product-details-tabs"
          className="pdp-tabs-section"
          aria-label="পণ্যের বিবরণ ও রেটিং"
        >
          <div className="pdp-tabs-bar" role="tablist" aria-label="পণ্যের তথ্য ট্যাব">
            <button
              type="button"
              role="tab"
              id="tab-description"
              aria-selected={activeTab === 'description'}
              aria-controls="panel-description"
              className={`pdp-tab-btn ${activeTab === 'description' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('description')}
            >
              {activeTab === 'description' && (
                <motion.span
                  layoutId="pdp-tab-indicator"
                  className="pdp-tab-indicator"
                  transition={SPRING_SNAPPY}
                />
              )}
              <span className="pdp-tab-btn-inner">
                <FileText size={16} aria-hidden="true" />
                <span>বিবরণ</span>
              </span>
            </button>

            <button
              type="button"
              role="tab"
              id="tab-reviews"
              aria-selected={activeTab === 'reviews'}
              aria-controls="panel-reviews"
              className={`pdp-tab-btn ${activeTab === 'reviews' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('reviews')}
            >
              {activeTab === 'reviews' && (
                <motion.span
                  layoutId="pdp-tab-indicator"
                  className="pdp-tab-indicator"
                  transition={SPRING_SNAPPY}
                />
              )}
              <span className="pdp-tab-btn-inner">
                <Star size={16} aria-hidden="true" />
                <span>
                  রেটিং
                  {reviewSummary.count > 0
                    ? ` (${toBanglaDigits(reviewSummary.count)})`
                    : ''}
                </span>
              </span>
            </button>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {activeTab === 'description' ? (
              <motion.div
                key="panel-description"
                id="panel-description"
                role="tabpanel"
                aria-labelledby="tab-description"
                className="pdp-tab-panel pdp-description-panel"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
              >
                <h2 className="pdp-tab-heading">পণ্যের বিস্তারিত বিবরণ</h2>
                {fullDescription ? (
                  <div className="pdp-full-description">{fullDescription}</div>
                ) : (
                  <p className="pdp-empty-description">
                    এই পণ্যের বিস্তারিত বিবরণ শীঘ্রই যুক্ত করা হবে।
                  </p>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="panel-reviews"
                id="panel-reviews"
                role="tabpanel"
                aria-labelledby="tab-reviews"
                className="pdp-tab-panel"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
              >
                <ProductReviewsSection
                  productId={product.id}
                  initialReviews={initialReviews}
                  initialSummary={initialReviewSummary}
                  onSummaryChange={setReviewSummary}
                  embedded
                />
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {relatedProducts.length > 0 && (
          <section className="related-section">
            <FadeInView className="section-header-row">
              <h2 className="section-title" style={{ fontSize: '22px' }}>
                অনুরূপ আরও পণ্য
              </h2>
            </FadeInView>

            <div className="product-grid">
              {relatedProducts.map((rel, index) => {
                const relOut = Number(rel.stock) <= 0;
                const relLow = !relOut && Number(rel.stock) <= 5;
                return (
                  <motion.article
                    key={rel.id}
                    className="product-card"
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={VIEWPORT_ONCE}
                    transition={{
                      duration: 0.36,
                      delay: Math.min(index * 0.04, 0.28),
                      ease: EASE_EDITORIAL,
                    }}
                  >
                    <button
                      type="button"
                      className="product-card-media-link product-card-media-btn"
                      aria-label={`${rel.name} — কুইক ভিউ দেখুন`}
                      onClick={() => setQuickViewProduct(rel)}
                    >
                      <ProductVisual
                        product={rel}
                        sizes="(max-width: 720px) 50vw, (max-width: 1360px) 25vw, 20vw"
                      />
                    </button>
                    <div className="product-card-body">
                      <h3 className="product-card-title">
                        <Link href={`/products/${encodeURIComponent(String(rel.slug || rel.id))}`}>
                          {rel.name}
                        </Link>
                      </h3>
                      <div className="product-card-footer">
                        <div className="product-price-block">
                          <div className="product-price-row">
                            <span className="product-price tabular">
                              {formatCurrency(rel.price, currency)}
                            </span>
                            {getDiscountPercent(rel.price, rel.compare_at_price) > 0 && (
                              <span className="product-compare-price tabular">
                                {formatCurrency(rel.compare_at_price, currency)}
                              </span>
                            )}
                          </div>
                          <span
                            className={`product-stock-note tabular ${
                              relOut ? 'is-out' : relLow ? 'is-low' : ''
                            }`}
                          >
                            {relOut ? (
                              'স্টক শেষ'
                            ) : (
                              <>
                                <span className="label-desktop">
                                  স্টকে আছে: {toBanglaDigits(rel.stock)}টি
                                </span>
                                <span className="label-mobile">
                                  স্টক: {toBanglaDigits(rel.stock)}
                                </span>
                              </>
                            )}
                          </span>
                        </div>
                        <ProductCartControl product={rel} />
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Mobile Sticky Bottom Bar — Social Icons Only */}
      {activeSocials.length > 0 && (
        <div
          className="mobile-pdp-sticky no-print"
          role="region"
          aria-label="সোশ্যাল যোগাযোগ লিংক"
        >
          <div className="mobile-pdp-social-row">
            {activeSocials.map((social) => {
              const meta = SOCIAL_PLATFORM_MAP[social.platform] || { color: '#52087f', label: social.label };
              const isExternal = /^https?:\/\//i.test(social.url);
              const hasCustomIcon = Boolean(
                String(social.icon_url || '').trim() && isSafeImageUrl(social.icon_url)
              );
              return (
                <a
                  key={social.id}
                  href={social.url}
                  target={isExternal ? '_blank' : undefined}
                  rel={isExternal ? 'noopener noreferrer' : undefined}
                  className={`mobile-pdp-social-icon ${hasCustomIcon ? 'has-custom-icon' : ''}`}
                  style={{ '--social-color': meta.color }}
                  aria-label={social.label || meta.label}
                  title={social.label || meta.label}
                >
                  <SocialIcon platform={social.platform} iconUrl={social.icon_url} size={20} />
                </a>
              );
            })}
          </div>
        </div>
      )}

      <ProductQuickViewModal
        product={quickViewProduct}
        currency={currency}
        onClose={() => setQuickViewProduct(null)}
      />
    </main>
  );
}
