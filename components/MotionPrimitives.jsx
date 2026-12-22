'use client';

import { MotionConfig, motion } from 'motion/react';

export const EASE_EDITORIAL = [0.22, 1, 0.36, 1];

export const SPRING_SNAPPY = {
  type: 'spring',
  stiffness: 420,
  damping: 32,
  mass: 0.78,
};

export const SPRING_SOFT = {
  type: 'spring',
  stiffness: 280,
  damping: 28,
  mass: 0.9,
};

export const VIEWPORT_ONCE = { once: true, amount: 'some' };

export const STAGGER_CONTAINER = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.02,
    },
  },
};

export const STAGGER_ITEM = {
  hidden: { opacity: 0, y: 14 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.38, ease: EASE_EDITORIAL },
  },
};

export function AppMotionProvider({ children }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.32, ease: EASE_EDITORIAL }}>
      {children}
    </MotionConfig>
  );
}

export function FadeInView({ children, className = '', delay = 0, y = 16 }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT_ONCE}
      transition={{ duration: 0.44, delay, ease: EASE_EDITORIAL }}
    >
      {children}
    </motion.div>
  );
}
