'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ArrowRight, X, Zap } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  getFlashSaleTimeLeft,
  isSafeFlashSaleUrl,
  toBanglaDigits,
} from '@/lib/commerce';
import { EASE_EDITORIAL } from './MotionPrimitives';

function padTwo(num) {
  return toBanglaDigits(String(Math.max(0, Math.floor(num))).padStart(2, '0'));
}

const clockListeners = new Set();
let clockTimer = null;
let cachedNowSec = 0;

function subscribeClock(listener) {
  clockListeners.add(listener);
  if (!clockTimer && typeof window !== 'undefined') {
    cachedNowSec = Math.floor(Date.now() / 1000) * 1000;
    clockTimer = window.setInterval(() => {
      cachedNowSec = Math.floor(Date.now() / 1000) * 1000;
      clockListeners.forEach((fn) => fn());
    }, 1000);
  }
  return () => {
    clockListeners.delete(listener);
    if (clockListeners.size === 0 && clockTimer) {
      window.clearInterval(clockTimer);
      clockTimer = null;
    }
  };
}

function getClientNow() {
  if (cachedNowSec === 0) {
    cachedNowSec = Math.floor(Date.now() / 1000) * 1000;
  }
  return cachedNowSec;
}

function getServerNow() {
  return 0;
}

const emptySubscribe = () => () => {};

export function FlashSaleBanner({ settings, previewMode = false }) {
  const enabled = previewMode ? true : settings?.flash_sale_enabled !== false;
  const badge = String(settings?.flash_sale_badge || 'ফ্ল্যাশ সেল').trim();
  const title = String(settings?.flash_sale_title || '').trim();
  const subtitle = String(settings?.flash_sale_subtitle || '').trim();
  const ctaLabel = String(settings?.flash_sale_cta_label || '').trim();
  const rawCtaUrl = String(settings?.flash_sale_cta_url || '').trim();
  const ctaUrl = rawCtaUrl && isSafeFlashSaleUrl(rawCtaUrl) ? rawCtaUrl : '';
  const endsAt = String(settings?.flash_sale_ends_at || '').trim();

  const dismissKey = useMemo(
    () => `pb_flash_dismissed:${endsAt}:${title}`,
    [endsAt, title]
  );

  const nowMs = useSyncExternalStore(
    endsAt ? subscribeClock : emptySubscribe,
    endsAt ? getClientNow : () => 1,
    getServerNow
  );
  const mounted = nowMs > 0;

  const storedDismissed = useSyncExternalStore(
    emptySubscribe,
    () => {
      if (previewMode) return false;
      try {
        return window.sessionStorage.getItem(dismissKey) === '1';
      } catch {
        return false;
      }
    },
    () => false
  );

  const [dismissedKeys, setDismissedKeys] = useState({});
  const dismissed = Boolean(dismissedKeys[dismissKey] || storedDismissed);

  const timeLeft = useMemo(() => {
    if (!endsAt) {
      return { active: false, expired: false, hasTimer: false, days: 0, hours: 0, minutes: 0, seconds: 0 };
    }
    if (!mounted) {
      return { active: true, expired: false, hasTimer: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
    }
    return getFlashSaleTimeLeft(endsAt, nowMs);
  }, [endsAt, mounted, nowMs]);

  const isExternal = /^https?:\/\//i.test(ctaUrl);

  function handleDismiss() {
    setDismissedKeys((prev) => ({ ...prev, [dismissKey]: true }));
    if (!previewMode) {
      try {
        window.sessionStorage.setItem(dismissKey, '1');
      } catch {
        // Ignore storage errors
      }
    }
  }

  const shouldShow =
    enabled &&
    Boolean(title) &&
    (previewMode || (!dismissed && (!endsAt || !timeLeft.expired)));

  return (
    <AnimatePresence initial={false}>
      {shouldShow && (
        <motion.div
          className={`flash-sale-banner ${previewMode ? 'is-preview' : ''}`}
          role="region"
          aria-label={badge || 'ফ্ল্যাশ সেল'}
          initial={previewMode ? false : { opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0, marginBottom: 0, overflow: 'hidden' }}
          transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
        >
          <div className="flash-sale-inner">
            <div className="flash-sale-copy">
              {badge && (
                <span className="flash-sale-badge">
                  <Zap size={12} aria-hidden="true" />
                  <span>{badge}</span>
                </span>
              )}
              <div className="flash-sale-text">
                <strong className="flash-sale-title">{title}</strong>
                {subtitle && <span className="flash-sale-subtitle">{subtitle}</span>}
              </div>
            </div>

            <div className="flash-sale-controls">
              {endsAt && timeLeft.hasTimer && !timeLeft.expired && (
                <div className="flash-sale-timer" aria-live="off" aria-label="বাকি সময়">
                  {timeLeft.days > 0 && (
                    <>
                      <span className="flash-timer-box tabular">
                        <strong>{mounted ? padTwo(timeLeft.days) : '--'}</strong>
                        <small>দিন</small>
                      </span>
                      <span className="flash-timer-sep" aria-hidden="true">:</span>
                    </>
                  )}
                  <span className="flash-timer-box tabular">
                    <strong>{mounted ? padTwo(timeLeft.hours) : '--'}</strong>
                    <small>ঘণ্টা</small>
                  </span>
                  <span className="flash-timer-sep" aria-hidden="true">:</span>
                  <span className="flash-timer-box tabular">
                    <strong>{mounted ? padTwo(timeLeft.minutes) : '--'}</strong>
                    <small>মিনিট</small>
                  </span>
                  <span className="flash-timer-sep" aria-hidden="true">:</span>
                  <span className="flash-timer-box tabular">
                    <strong>{mounted ? padTwo(timeLeft.seconds) : '--'}</strong>
                    <small>সেকেন্ড</small>
                  </span>
                </div>
              )}

              {ctaLabel && ctaUrl && !previewMode && (
                isExternal ? (
                  <a
                    href={ctaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flash-sale-cta"
                  >
                    <span>{ctaLabel}</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </a>
                ) : (
                  <Link href={ctaUrl} className="flash-sale-cta">
                    <span>{ctaLabel}</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                )
              )}

              {!previewMode && (
                <button
                  type="button"
                  className="flash-sale-close"
                  onClick={handleDismiss}
                  aria-label="ফ্ল্যাশ সেল ব্যানার বন্ধ করুন"
                  title="বন্ধ করুন"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
