'use client';

import { motion } from 'motion/react';
import { EASE_EDITORIAL } from '@/components/MotionPrimitives';

export default function Template({ children }) {
  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
    >
      {children}
    </motion.div>
  );
}
