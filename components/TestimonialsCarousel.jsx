'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, MessageSquareQuote, Quote, Star } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { StarRating } from './StarRating';
import { EASE_EDITORIAL, FadeInView } from './MotionPrimitives';
import { formatBanglaRating, toBanglaDigits } from '@/lib/commerce';

function formatReviewDate(iso) {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('bn-BD', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(iso));
  } catch {
    return toBanglaDigits(String(iso).slice(0, 10));
  }
}

export function TestimonialsCarousel({ reviews = [] }) {
  const safeReviews = useMemo(
    () => (Array.isArray(reviews) ? reviews.filter((r) => r && r.comment) : []),
    [reviews]
  );

  const [perPage, setPerPage] = useState(3);
  const [pageIndex, setPageIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    function handleResize() {
      const w = window.innerWidth;
      if (w < 680) {
        setPerPage(1);
      } else if (w < 1040) {
        setPerPage(2);
      } else {
        setPerPage(3);
      }
    }
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const totalPages = Math.max(1, Math.ceil(safeReviews.length / perPage));
  const currentPage = pageIndex % totalPages;

  useEffect(() => {
    if (totalPages <= 1 || paused) return undefined;
    const timer = window.setInterval(() => {
      setPageIndex((prev) => (prev + 1) % totalPages);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [totalPages, paused]);

  const visibleReviews = useMemo(() => {
    if (safeReviews.length === 0) return [];
    const start = currentPage * perPage;
    return safeReviews.slice(start, start + perPage);
  }, [safeReviews, currentPage, perPage]);

  const averageRating = useMemo(() => {
    if (safeReviews.length === 0) return 0;
    const sum = safeReviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
    return Math.round((sum / safeReviews.length) * 10) / 10;
  }, [safeReviews]);

  function handlePrev() {
    setPageIndex((prev) => (prev - 1 + totalPages) % totalPages);
  }

  function handleNext() {
    setPageIndex((prev) => (prev + 1) % totalPages);
  }

  return (
    <section
      className="testimonials-section"
      aria-label="গ্রাহকদের মতামত ও রিভিউ"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="container">
        <FadeInView className="section-header-row testimonials-header">
          <div>
            <h2 className="section-title">গ্রাহকদের মতামত</h2>
            <p className="section-meta tabular">
              {safeReviews.length > 0
                ? `গড় রেটিং ${formatBanglaRating(averageRating)} · মোট ${toBanglaDigits(safeReviews.length)}টি যাচাইকৃত রিভিউ`
                : 'আমাদের ক্রেতাদের প্রকৃত অভিজ্ঞতা ও রেটিং এখানে দেখানো হবে'}
            </p>
          </div>

          {totalPages > 1 && (
            <div className="testimonials-nav-controls" aria-label="রিভিউ স্লাইড নিয়ন্ত্রণ">
              <button
                type="button"
                className="testimonials-arrow-btn"
                onClick={handlePrev}
                aria-label="আগের মতামত দেখুন"
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="testimonials-arrow-btn"
                onClick={handleNext}
                aria-label="পরের মতামত দেখুন"
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
          )}
        </FadeInView>

        {safeReviews.length === 0 ? (
          <div className="testimonials-empty-card">
            <span className="testimonials-empty-icon" aria-hidden="true">
              <MessageSquareQuote size={24} />
            </span>
            <div>
              <h3 className="testimonials-empty-title">এখনো কোনো গ্রাহক রিভিউ নেই</h3>
              <p className="testimonials-empty-text">
                যেকোনো পণ্যের বিস্তারিত পেজে গিয়ে রেটিং ও মতামত দিলে তা এখানে যুক্ত হবে।
              </p>
            </div>
            <Link href="/#catalog" className="btn btn-outline btn-sm">
              <Star size={14} aria-hidden="true" />
              <span>পণ্য দেখুন</span>
            </Link>
          </div>
        ) : (
          <>
            <div className="testimonials-carousel-viewport">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`page-${currentPage}-per-${perPage}`}
                  className="testimonials-grid"
                  initial={{ opacity: 0, x: 18 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -18 }}
                  transition={{ duration: 0.32, ease: EASE_EDITORIAL }}
                >
                  {visibleReviews.map((review) => {
                    const initial = String(review.reviewer_name || 'গ').trim().charAt(0) || 'গ';
                    return (
                      <article key={review.id} className="testimonial-card">
                        <div className="testimonial-card-top">
                          <StarRating value={review.rating} size={15} />
                          <Quote size={18} className="testimonial-quote-icon" aria-hidden="true" />
                        </div>

                        <p className="testimonial-comment">“{review.comment}”</p>

                        <div className="testimonial-footer">
                          <div className="testimonial-author-row">
                            <span className="testimonial-avatar" aria-hidden="true">
                              {initial}
                            </span>
                            <div className="testimonial-author-info">
                              <strong className="testimonial-author-name">
                                {review.reviewer_name}
                              </strong>
                              {review.created_at && (
                                <span className="testimonial-date tabular">
                                  {formatReviewDate(review.created_at)}
                                </span>
                              )}
                            </div>
                          </div>

                          {review.product_id && review.product_name && (
                            <Link
                              href={`/products/${review.product_id}`}
                              className="testimonial-product-link"
                            >
                              {review.product_name}
                            </Link>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </motion.div>
              </AnimatePresence>
            </div>

            {totalPages > 1 && (
              <div className="testimonials-dots" role="tablist" aria-label="মতামত পেজ নির্দেশক">
                {Array.from({ length: totalPages }).map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    role="tab"
                    aria-selected={idx === currentPage}
                    aria-label={`পেজ ${toBanglaDigits(idx + 1)}`}
                    className={`testimonials-dot ${idx === currentPage ? 'is-active' : ''}`}
                    onClick={() => setPageIndex(idx)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
