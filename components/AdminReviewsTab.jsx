'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MessageSquare,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ProductVisual } from './ProductVisual';
import { RATING_LABELS_BN, StarRating } from './StarRating';
import { EASE_EDITORIAL, STAGGER_CONTAINER, STAGGER_ITEM } from './MotionPrimitives';
import { formatBanglaRating, toBanglaDigits } from '@/lib/commerce';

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

export function AdminReviewsTab({
  reviewData,
  deletingReviewId,
  onDeleteReview,
}) {
  const [search, setSearch] = useState('');
  const [collapsedIds, setCollapsedIds] = useState(() => new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const groups = useMemo(
    () => (Array.isArray(reviewData?.groups) ? reviewData.groups : []).filter((g) => g.review_count > 0),
    [reviewData]
  );
  const totals = reviewData?.totals || {
    totalReviews: 0,
    reviewedProductsCount: 0,
    overallAverage: 0,
  };

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter((g) => {
      const prodMatch = [g.product_name, g.product_sku, g.category_name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
      if (prodMatch) return true;
      return (g.reviews || []).some((r) =>
        [r.reviewer_name, r.comment].filter(Boolean).join(' ').toLowerCase().includes(q)
      );
    });
  }, [groups, search]);

  function toggleGroup(productId) {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) {
        next.delete(productId);
      } else {
        next.add(productId);
      }
      return next;
    });
  }

  return (
    <div className="admin-reviews-wrap">
      <motion.div
        className="kpi-grid kpi-grid-3"
        variants={STAGGER_CONTAINER}
        initial="hidden"
        animate="show"
      >
        <motion.div variants={STAGGER_ITEM} className="kpi-card">
          <p className="kpi-label">মোট রিভিউ</p>
          <p className="kpi-value tabular">{toBanglaDigits(totals.totalReviews)}টি</p>
          <p className="kpi-sub">সকল পণ্যে প্রাপ্ত রিভিউ</p>
        </motion.div>
        <motion.div variants={STAGGER_ITEM} className="kpi-card">
          <p className="kpi-label">রিভিউযুক্ত পণ্য</p>
          <p className="kpi-value tabular">{toBanglaDigits(totals.reviewedProductsCount)}টি</p>
          <p className="kpi-sub">শুধুমাত্র রিভিউ থাকা পণ্য তালিকাভুক্ত</p>
        </motion.div>
        <motion.div variants={STAGGER_ITEM} className="kpi-card">
          <p className="kpi-label">গড় রেটিং</p>
          <p className="kpi-value tabular" style={{ color: 'var(--rating-ink)' }}>
            {formatBanglaRating(totals.overallAverage)} / ৫
          </p>
          <div style={{ marginTop: '2px' }}>
            <StarRating value={totals.overallAverage} size={15} />
          </div>
        </motion.div>
      </motion.div>

      <section className="data-section">
        <div className="data-section-header">
          <div>
            <h2 className="data-section-title tabular">
              রিভিউযুক্ত পণ্যসমূহ ({toBanglaDigits(filteredGroups.length)}টি)
            </h2>
            <p className="section-meta">
              এখানে শুধুমাত্র সেই পণ্যগুলো দেখানো হচ্ছে যেগুলোতে অন্তত একটি রিভিউ রয়েছে।
            </p>
          </div>

          {groups.length > 0 && (
            <div className="search-box">
              <Search size={15} className="search-box-icon" aria-hidden="true" />
              <input
                type="search"
                className="search-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="পণ্য, নাম বা রিভিউ খুঁজুন..."
                aria-label="রিভিউ খুঁজুন"
              />
              {search && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => setSearch('')}
                  aria-label="সার্চ মুছুন"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>

        {groups.length === 0 ? (
          <div className="admin-reviews-empty">
            <MessageSquare size={28} aria-hidden="true" className="reviews-empty-icon" />
            <h3 className="reviews-empty-title">এখনো কোনো পণ্যে রিভিউ জমা পড়েনি</h3>
            <p className="reviews-empty-text">
              ক্রেতারা কোনো পণ্যের বিস্তারিত পেজ থেকে রিভিউ দিলে তা এখানে সেই পণ্যের অধীনে দেখা যাবে।
            </p>
          </div>
        ) : filteredGroups.length === 0 ? (
          <div className="admin-reviews-empty">
            <p className="reviews-empty-text">অনুসন্ধানের সাথে মিল থাকা কোনো রিভিউ পাওয়া যায়নি।</p>
          </div>
        ) : (
          <div className="admin-review-groups">
            {filteredGroups.map((group, groupIdx) => {
              const isExpanded = !collapsedIds.has(group.product_id);
              return (
                <motion.article
                  key={group.product_id}
                  layout
                  className="admin-review-group-card"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.3,
                    delay: Math.min(groupIdx * 0.04, 0.2),
                    ease: EASE_EDITORIAL,
                  }}
                >
                  <div className="admin-review-group-header">
                    <div className="admin-review-product-meta">
                      <div className="admin-review-thumb">
                        <ProductVisual
                          product={{
                            id: group.product_id,
                            name: group.product_name,
                            sku: group.product_sku,
                            image_url: group.product_image_url,
                            category_name: group.category_name,
                          }}
                          sizes="56px"
                        />
                      </div>
                      <div className="admin-review-product-info">
                        <div className="admin-review-product-title-row">
                          <h3 className="admin-review-product-title">{group.product_name}</h3>
                          <Link
                            href={`/products/${group.product_id}#reviews`}
                            target="_blank"
                            rel="noreferrer"
                            className="admin-review-ext-link"
                            aria-label={`${group.product_name} পণ্যের পেজ দেখুন`}
                          >
                            <ExternalLink size={13} aria-hidden="true" />
                            <span>পণ্য দেখুন</span>
                          </Link>
                        </div>
                        <div className="admin-review-product-sub tabular">
                          {group.product_sku && <span>SKU: {group.product_sku}</span>}
                          {group.category_name && <span>{group.category_name}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="admin-review-group-right">
                      <div className="admin-review-group-rating">
                        <StarRating value={group.average_rating} size={14} />
                        <span className="tabular admin-review-group-score">
                          {formatBanglaRating(group.average_rating)} ({toBanglaDigits(group.review_count)}টি রিভিউ)
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        aria-expanded={isExpanded}
                        onClick={() => toggleGroup(group.product_id)}
                      >
                        <span>{isExpanded ? 'লুকান' : 'দেখুন'}</span>
                        {isExpanded ? (
                          <ChevronUp size={14} aria-hidden="true" />
                        ) : (
                          <ChevronDown size={14} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        key="rev-list"
                        className="admin-review-list-wrap"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.26, ease: EASE_EDITORIAL }}
                      >
                        <div className="admin-review-list">
                          {(group.reviews || []).map((rev) => {
                            const isConfirming = confirmDeleteId === rev.id;
                            const isDeleting = deletingReviewId === rev.id;
                            return (
                              <div key={rev.id} className="admin-review-row">
                                <div className="admin-review-row-body">
                                  <div className="admin-review-row-top">
                                    <strong className="admin-review-author">{rev.reviewer_name}</strong>
                                    <span className="admin-review-rating-inline">
                                      <StarRating value={rev.rating} size={13} />
                                      <span className="review-item-rating-label">
                                        {RATING_LABELS_BN[rev.rating] || ''}
                                      </span>
                                    </span>
                                    <time
                                      className="review-item-date tabular"
                                      dateTime={rev.created_at || undefined}
                                    >
                                      {formatBanglaDate(rev.created_at)}
                                    </time>
                                  </div>
                                  <p className="admin-review-comment">{rev.comment}</p>
                                </div>

                                <div className="admin-review-row-actions">
                                  {isConfirming ? (
                                    <>
                                      <button
                                        type="button"
                                        className="btn btn-danger btn-sm"
                                        disabled={isDeleting}
                                        onClick={async () => {
                                          await onDeleteReview(rev.id);
                                          setConfirmDeleteId(null);
                                        }}
                                      >
                                        {isDeleting ? 'মুছে যাচ্ছে...' : 'নিশ্চিত করুন'}
                                      </button>
                                      <button
                                        type="button"
                                        className="btn btn-outline btn-sm"
                                        disabled={isDeleting}
                                        onClick={() => setConfirmDeleteId(null)}
                                      >
                                        বাতিল
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      className="btn btn-danger btn-sm"
                                      aria-label={`${rev.reviewer_name} এর রিভিউ মুছুন`}
                                      onClick={() => setConfirmDeleteId(rev.id)}
                                    >
                                      <Trash2 size={13} aria-hidden="true" />
                                      <span>মুছুন</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
