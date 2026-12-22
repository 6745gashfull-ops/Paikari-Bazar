'use client';

import { motion } from 'motion/react';
import { EASE_EDITORIAL } from '@/components/MotionPrimitives';

export default function Template({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: EASE_EDITORIAL }}
    >
      {children}
    </motion.div>
  );
}
