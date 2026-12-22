'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { EASE_EDITORIAL, SPRING_SNAPPY } from './MotionPrimitives';
import { isSafeImageUrl, toBanglaDigits } from '@/lib/commerce';

const FALLBACK_SLIDES = [
  {
    id: 'fallback-1',
    image_url: '',
    product_id: null,
    product_name: 'পাইকারি বাজার',
  },
];

const AUTO_INTERVAL_MS = 5000;
const SWIPE_THRESHOLD_PX = 45;

export function HeroSlider({ slides = [] }) {
  const safeSlides =
    Array.isArray(slides) && slides.length > 0
      ? slides.filter(
          (s) =>
            typeof s?.image_url === 'string' &&
            s.image_url.trim().length > 0 &&
            isSafeImageUrl(s.image_url)
        )
      : FALLBACK_SLIDES;
  const activeSlides = safeSlides.length > 0 ? safeSlides : FALLBACK_SLIDES;
  const slideCount = activeSlides.length;

  const [activeIndex, setActiveIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [timerTick, setTimerTick] = useState(0);

  const pointerStartX = useRef(0);
  const pointerStartY = useRef(0);
  const pointerIdRef = useRef(null);
  const gestureLockRef = useRef('idle');

  const currentIdx = slideCount > 0 ? ((activeIndex % slideCount) + slideCount) % slideCount : 0;

  useEffect(() => {
    if (slideCount <= 1 || isDragging) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slideCount);
    }, AUTO_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [slideCount, isDragging, timerTick]);

  function goToSlide(nextIdx) {
    if (slideCount <= 1) return;
    const wrapped = ((nextIdx % slideCount) + slideCount) % slideCount;
    setActiveIndex(wrapped);
    setTimerTick((t) => t + 1);
  }

  function handlePointerDown(e) {
    if (slideCount <= 1) return;
    // Do not intercept indicator dot or CTA link/button clicks inside the slide
    if (e.target.closest('button, a')) return;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    pointerIdRef.current = e.pointerId;
    pointerStartX.current = e.clientX;
    pointerStartY.current = e.clientY;
    gestureLockRef.current = e.pointerType === 'mouse' ? 'horizontal' : 'pending';
    if (e.pointerType === 'mouse') {
      setIsDragging(true);
      setDragOffset(0);
    }
  }

  function handlePointerMove(e) {
    if (pointerIdRef.current !== e.pointerId || gestureLockRef.current === 'vertical') return;
    const dx = e.clientX - pointerStartX.current;
    const dy = e.clientY - pointerStartY.current;
    if (gestureLockRef.current === 'pending') {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        gestureLockRef.current = 'vertical';
        pointerIdRef.current = null;
        return;
      }
      gestureLockRef.current = 'horizontal';
      setIsDragging(true);
    }
    if (gestureLockRef.current === 'horizontal') {
      setDragOffset(dx);
    }
  }

  function finishDrag(e) {
    if (pointerIdRef.current !== e.pointerId) {
      return;
    }
    const wasHorizontal = gestureLockRef.current === 'horizontal';
    const delta = e.clientX - pointerStartX.current;
    pointerIdRef.current = null;
    gestureLockRef.current = 'idle';
    setIsDragging(false);
    setDragOffset(0);
    if (!wasHorizontal) return;
    if (delta <= -SWIPE_THRESHOLD_PX) {
      goToSlide(currentIdx + 1);
    } else if (delta >= SWIPE_THRESHOLD_PX) {
      goToSlide(currentIdx - 1);
    } else {
      setTimerTick((t) => t + 1);
    }
  }

  const translateStyle = {
    transform: `translate3d(calc(-${currentIdx * 100}% + ${dragOffset}px), 0, 0)`,
    transition: isDragging ? 'none' : 'transform 480ms cubic-bezier(0.22, 1, 0.36, 1)',
  };

  return (
    <div
      className={`hero-slider ${isDragging ? 'is-dragging' : ''}`}
      role="region"
      aria-roledescription="carousel"
      aria-label="প্রধান ব্যানার স্লাইডার"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
    >
      <div className="hero-slider-track" style={translateStyle}>
        {activeSlides.map((slide, idx) => {
          const hasProduct = Boolean(slide.product_id);
          const productTitle = String(slide.product_name || '').trim();
          const HeadingTag = idx === currentIdx ? 'h1' : 'h2';
          const slideSrc = typeof slide.image_url === 'string' ? slide.image_url.trim() : '';

          const isCurrent = idx === currentIdx;
          return (
            <div key={slide.id ?? idx} className="hero-slide">
              <motion.div
                className="hero-slide-img-wrap"
                animate={{ scale: isCurrent ? 1 : 1.04 }}
                transition={{ duration: isCurrent ? 4.8 : 0.6, ease: EASE_EDITORIAL }}
              >
                {slideSrc ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={slideSrc}
                      alt={productTitle || `পাইকারি বাজার ব্যানার ${toBanglaDigits(idx + 1)}`}
                      className="hero-slide-img"
                      draggable={false}
                      referrerPolicy="no-referrer"
                    />
                  </>
                ) : (
                  <div
                    className="hero-slide-img"
                    style={{
                      background:
                        'linear-gradient(135deg, #2d0647 0%, #52087f 52%, #7d1fa8 100%)',
                    }}
                    aria-hidden="true"
                  />
                )}
              </motion.div>
              <div className="hero-slide-scrim" aria-hidden="true" />
              <div className="hero-slide-overlay-wrap container">
                <motion.div
                  className="hero-slide-overlay"
                  initial={false}
                  animate={isCurrent ? { opacity: 1, y: 0 } : { opacity: 0.4, y: 12 }}
                  transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
                >
                  {productTitle && (
                    <HeadingTag className="hero-slide-title">{productTitle}</HeadingTag>
                  )}
                  <div className="hero-slide-actions">
                    {hasProduct && (
                      <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }} transition={SPRING_SNAPPY}>
                        <Link
                          href={`/products/${encodeURIComponent(String(slide.product_slug || slide.product_id))}`}
                          className="btn hero-slide-btn-primary"
                          draggable={false}
                        >
                          <span>দেখুন</span>
                          <ArrowRight size={15} aria-hidden="true" />
                        </Link>
                      </motion.div>
                    )}
                    <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }} transition={SPRING_SNAPPY}>
                      <a
                        href="#categories"
                        className="btn hero-slide-btn-secondary"
                        draggable={false}
                      >
                        সকল ক্যাটাগরি
                      </a>
                    </motion.div>
                  </div>
                </motion.div>
              </div>
            </div>
          );
        })}
      </div>

      {slideCount > 1 && (
        <div className="hero-slider-dots" role="tablist" aria-label="স্লাইড নির্বাচন">
          {activeSlides.map((slide, idx) => {
            const isCurrent = idx === currentIdx;
            return (
              <motion.button
                key={slide.id ?? idx}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                aria-label={`স্লাইড ${toBanglaDigits(idx + 1)}`}
                className={`hero-slider-dot ${isCurrent ? 'is-active' : ''}`}
                whileHover={{ scaleY: 1.4 }}
                whileTap={{ scale: 0.9 }}
                transition={{ duration: 0.16 }}
                onClick={() => goToSlide(idx)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
