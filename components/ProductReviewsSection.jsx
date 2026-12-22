'use client';

import { useState } from 'react';
import { Check, MessageSquare, Star } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { RATING_LABELS_BN, StarRating } from './StarRating';
import { EASE_EDITORIAL, FadeInView, SPRING_SNAPPY, VIEWPORT_ONCE } from './MotionPrimitives';
import {
  formatBanglaRating,
  toBanglaDigits,
  validateReviewPayload,
} from '@/lib/commerce';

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

export function ProductReviewsSection({
  productId,
  initialReviews = [],
  initialSummary = { count: 0, average: 0, distribution: [] },
  onSummaryChange,
  embedded = false,
}) {
  const [reviews, setReviews] = useState(initialReviews);
  const [summary, setSummary] = useState(initialSummary);

  const [reviewerName, setReviewerName] = useState('');
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const displayedRating = hoverRating || rating;
  const distribution =
    Array.isArray(summary?.distribution) && summary.distribution.length === 5
      ? summary.distribution
      : [5, 4, 3, 2, 1].map((star) => ({ star, count: 0, percent: 0 }));

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError('');
    setSubmitSuccess('');

    const check = validateReviewPayload({
      reviewer_name: reviewerName,
      rating,
      comment,
    });

    if (!check.valid) {
      setFieldErrors(check.errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const res = await fetch(`/api/products/${productId}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(check.clean),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data?.errors) {
          setFieldErrors(data.errors);
        }
        setSubmitError(data?.error || 'রিভিউ জমা দেওয়া যায়নি। আবার চেষ্টা করুন।');
        setSubmitting(false);
        return;
      }

      const nextReviews = Array.isArray(data?.reviews) ? data.reviews : reviews;
      const nextSummary = data?.summary || summary;
      setReviews(nextReviews);
      setSummary(nextSummary);
      if (typeof onSummaryChange === 'function') {
        onSummaryChange(nextSummary);
      }

      setReviewerName('');
      setRating(0);
      setHoverRating(0);
      setComment('');
      setSubmitSuccess('ধন্যবাদ! আপনার রিভিউ সফলভাবে যুক্ত হয়েছে।');
    } catch {
      setSubmitError('নেটওয়ার্ক সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      id="reviews"
      className={embedded ? 'reviews-section is-embedded' : 'reviews-section'}
      aria-labelledby="reviews-heading"
    >
      <FadeInView className="section-header-row">
        <div>
          <h2 id="reviews-heading" className="section-title">
            ক্রেতাদের রিভিউ ও রেটিং
          </h2>
          <p className="section-meta tabular">
            {summary.count > 0
              ? `মোট ${toBanglaDigits(summary.count)}টি রিভিউয়ের ভিত্তিতে গড় রেটিং ${formatBanglaRating(summary.average)} / ৫`
              : 'এই পণ্য সম্পর্কে আপনার অভিজ্ঞতা সবার সাথে শেয়ার করুন।'}
          </p>
        </div>
      </FadeInView>

      <div className="reviews-layout">
        {/* Left: Rating Summary + Write a Review Form */}
        <div className="reviews-sidebar">
          <div className="panel-card reviews-summary-card">
            <div className="reviews-summary-top">
              <div className="reviews-avg-block">
                <div className="reviews-avg-score tabular">
                  {formatBanglaRating(summary.average)}
                </div>
                <StarRating value={summary.average} size={16} />
                <div className="reviews-avg-count tabular">
                  {toBanglaDigits(summary.count)}টি রিভিউ
                </div>
              </div>

              <div className="reviews-bars" aria-label="রেটিং বিভাজন">
                {distribution.map((row) => (
                  <div key={row.star} className="reviews-bar-row">
                    <span className="reviews-bar-label tabular">
                      {toBanglaDigits(row.star)} স্টার
                    </span>
                    <div className="reviews-bar-track" aria-hidden="true">
                      <motion.div
                        className="reviews-bar-fill"
                        initial={{ scaleX: 0 }}
                        whileInView={{ scaleX: Math.max(0, Math.min(1, (row.percent || 0) / 100)) }}
                        viewport={VIEWPORT_ONCE}
                        transition={{ duration: 0.55, ease: EASE_EDITORIAL }}
                      />
                    </div>
                    <span className="reviews-bar-count tabular">
                      {toBanglaDigits(row.count)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="panel-card reviews-form-card">
            <div>
              <h3 className="panel-heading">আপনার রিভিউ লিখুন</h3>
              <p className="panel-subheading">পণ্যটির মান ও অভিজ্ঞতা সম্পর্কে রেটিং দিন।</p>
            </div>

            <AnimatePresence initial={false}>
              {submitError && (
                <motion.div
                  key="rev-err"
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

              {submitSuccess && (
                <motion.div
                  key="rev-ok"
                  className="alert-box reviews-success-box"
                  role="status"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <Check size={15} aria-hidden="true" />
                  <span>{submitSuccess}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <form onSubmit={handleSubmit} className="form-grid" noValidate>
              <div className="field-group">
                <span id="rating-picker-label" className="field-label">
                  আপনার রেটিং *
                </span>
                <div
                  className="rating-picker-row"
                  role="radiogroup"
                  aria-labelledby="rating-picker-label"
                  onMouseLeave={() => setHoverRating(0)}
                >
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = star <= displayedRating;
                    const labelText = `${toBanglaDigits(star)} স্টার (${RATING_LABELS_BN[star]})`;
                    return (
                      <motion.button
                        key={star}
                        type="button"
                        role="radio"
                        aria-checked={rating === star}
                        aria-label={labelText}
                        className={`rating-picker-btn ${active ? 'is-active' : ''}`}
                        whileHover={{ scale: 1.18 }}
                        whileTap={{ scale: 0.88 }}
                        transition={SPRING_SNAPPY}
                        onMouseEnter={() => setHoverRating(star)}
                        onFocus={() => setHoverRating(star)}
                        onBlur={() => setHoverRating(0)}
                        onClick={() => {
                          setRating(star);
                          setFieldErrors((prev) => ({ ...prev, rating: undefined }));
                        }}
                      >
                        <Star
                          size={20}
                          fill={active ? 'currentColor' : 'none'}
                          aria-hidden="true"
                        />
                      </motion.button>
                    );
                  })}
                  <span className="rating-picker-caption">
                    {displayedRating > 0 ? RATING_LABELS_BN[displayedRating] : 'স্টার নির্বাচন করুন'}
                  </span>
                </div>
                {fieldErrors.rating && <span className="field-error">{fieldErrors.rating}</span>}
              </div>

              <div className="field-group">
                <label htmlFor="review_name" className="field-label">
                  আপনার নাম *
                </label>
                <input
                  id="review_name"
                  type="text"
                  maxLength={100}
                  className={`field-input ${fieldErrors.reviewer_name ? 'is-error' : ''}`}
                  value={reviewerName}
                  onChange={(e) => {
                    setReviewerName(e.target.value);
                    if (fieldErrors.reviewer_name) {
                      setFieldErrors((prev) => ({ ...prev, reviewer_name: undefined }));
                    }
                  }}
                  placeholder="যেমন: তানভীর আহমেদ"
                  required
                />
                {fieldErrors.reviewer_name && (
                  <span className="field-error">{fieldErrors.reviewer_name}</span>
                )}
              </div>

              <div className="field-group">
                <label htmlFor="review_comment" className="field-label">
                  আপনার মতামত *
                </label>
                <textarea
                  id="review_comment"
                  maxLength={1200}
                  className={`field-textarea ${fieldErrors.comment ? 'is-error' : ''}`}
                  value={comment}
                  onChange={(e) => {
                    setComment(e.target.value);
                    if (fieldErrors.comment) {
                      setFieldErrors((prev) => ({ ...prev, comment: undefined }));
                    }
                  }}
                  placeholder="পণ্যটির মান, সাইজ বা ডেলিভারি অভিজ্ঞতা সম্পর্কে লিখুন..."
                  required
                />
                {fieldErrors.comment && (
                  <span className="field-error">{fieldErrors.comment}</span>
                )}
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={submitting}
              >
                {submitting ? 'জমা হচ্ছে...' : 'রিভিউ জমা দিন'}
              </button>
            </form>
          </div>
        </div>

        {/* Right: List of Submitted Reviews */}
        <div className="reviews-list-col">
          {reviews.length === 0 ? (
            <div className="reviews-empty-state">
              <MessageSquare size={26} aria-hidden="true" className="reviews-empty-icon" />
              <h3 className="reviews-empty-title">এখনো কোনো রিভিউ দেওয়া হয়নি</h3>
              <p className="reviews-empty-text">
                আপনিই প্রথম ক্রেতা হিসেবে এই পণ্যটির সম্পর্কে আপনার মূল্যবান মতামত দিন।
              </p>
            </div>
          ) : (
            <div className="reviews-list" aria-label="রিভিউ তালিকা">
              <AnimatePresence initial={false}>
                {reviews.map((rev, index) => (
                  <motion.article
                    key={rev.id}
                    layout
                    className="review-item-card"
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    viewport={VIEWPORT_ONCE}
                    transition={{
                      duration: 0.34,
                      delay: Math.min(index * 0.04, 0.2),
                      ease: EASE_EDITORIAL,
                    }}
                  >
                    <div className="review-item-header">
                      <div className="review-item-author-block">
                        <span className="review-item-author">{rev.reviewer_name}</span>
                        <div className="review-item-stars-row">
                          <StarRating value={rev.rating} size={14} />
                          <span className="review-item-rating-label">
                            {RATING_LABELS_BN[rev.rating] || ''}
                          </span>
                        </div>
                      </div>
                      <time
                        className="review-item-date tabular"
                        dateTime={rev.created_at || undefined}
                      >
                        {formatBanglaDate(rev.created_at)}
                      </time>
                    </div>
                    <p className="review-item-comment">{rev.comment}</p>
                  </motion.article>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
