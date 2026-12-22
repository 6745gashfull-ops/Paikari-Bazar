'use client';

import { Star } from 'lucide-react';
import { formatBanglaRating, toBanglaDigits } from '@/lib/commerce';

export const RATING_LABELS_BN = {
  1: 'খুব খারাপ',
  2: 'দুর্বল',
  3: 'মোটামুটি',
  4: 'ভালো',
  5: 'চমৎকার',
};

export function StarRating({ value = 0, size = 15, className = '' }) {
  const numeric = Number(value);
  const safe = Number.isFinite(numeric) ? Math.max(0, Math.min(5, numeric)) : 0;
  const filledCount = Math.round(safe);

  return (
    <span
      className={`star-rating ${className}`.trim()}
      role="img"
      aria-label={`${toBanglaDigits(5)} এর মধ্যে ${formatBanglaRating(safe)} স্টার`}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const active = star <= filledCount;
        return (
          <Star
            key={star}
            size={size}
            className={`star-icon ${active ? 'is-filled' : 'is-empty'}`}
            fill={active ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
        );
      })}
    </span>
  );
}
