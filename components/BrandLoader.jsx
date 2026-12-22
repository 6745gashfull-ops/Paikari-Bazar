'use client';

import { ShoppingBag, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { EASE_EDITORIAL } from './MotionPrimitives';

export function BrandLoader({
  label = 'লোড হচ্ছে...',
  sublabel = 'পাইকারি বাজার',
  fullScreen = false,
  compact = false,
}) {
  const wrapperClass = [
    'brand-loader-wrap',
    fullScreen ? 'is-fullscreen' : '',
    compact ? 'is-compact' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <motion.div
      className={wrapperClass}
      role="status"
      aria-live="polite"
      aria-label={label}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
    >
      <div className="brand-loader-stage" aria-hidden="true">
        <motion.span
          className="brand-loader-ring is-outer"
          animate={{ rotate: 360 }}
          transition={{ duration: 2.2, ease: 'linear', repeat: Infinity }}
        />
        <motion.span
          className="brand-loader-ring is-inner"
          animate={{ rotate: -360 }}
          transition={{ duration: 1.5, ease: 'linear', repeat: Infinity }}
        />
        <motion.span
          className="brand-loader-orb"
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ duration: 1.5, ease: 'easeInOut', repeat: Infinity }}
        >
          <ShoppingBag size={compact ? 18 : 22} strokeWidth={2.2} />
        </motion.span>
        <motion.span
          className="brand-loader-sparkle is-a"
          animate={{ scale: [0.6, 1.15, 0.6], opacity: [0.35, 1, 0.35] }}
          transition={{ duration: 1.6, ease: 'easeInOut', repeat: Infinity }}
        >
          <Sparkles size={13} />
        </motion.span>
        <motion.span
          className="brand-loader-sparkle is-b"
          animate={{ scale: [0.7, 1.1, 0.7], opacity: [0.3, 0.95, 0.3] }}
          transition={{ duration: 1.6, delay: 0.55, ease: 'easeInOut', repeat: Infinity }}
        >
          <Sparkles size={11} />
        </motion.span>
      </div>

      <div className="brand-loader-copy">
        <p className="brand-loader-label">{label}</p>
        {!compact && sublabel && <p className="brand-loader-sub">{sublabel}</p>}
      </div>

      <div className="brand-loader-bar" aria-hidden="true">
        <motion.span
          className="brand-loader-bar-fill"
          animate={{ x: ['-100%', '220%'] }}
          transition={{ duration: 1.35, ease: [0.45, 0, 0.2, 1], repeat: Infinity }}
        />
      </div>

      <div className="brand-loader-dots" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="brand-loader-dot"
            animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4] }}
            transition={{
              duration: 0.95,
              delay: i * 0.16,
              ease: 'easeInOut',
              repeat: Infinity,
            }}
          />
        ))}
      </div>
    </motion.div>
  );
}
