'use client';

import { isSafeImageUrl } from '@/lib/commerce';
import { useState } from 'react';
import { ShimmerImage } from './ShimmerImage';
import {
  Award,
  BookOpen,
  Box,
  Briefcase,
  Coffee,
  Grid,
  Home,
  Lamp,
  Layers,
  Lightbulb,
  Package,
  Shirt,
  ShoppingBag,
  Sofa,
  Sparkles,
  Sun,
  Tag,
  Utensils,
} from 'lucide-react';

const ICON_MAP = {
  Lamp,
  Sun,
  Lightbulb,
  Box,
  Package,
  Coffee,
  Sparkles,
  Briefcase,
  Layers,
  BookOpen,
  Shirt,
  Sofa,
  Home,
  Utensils,
  ShoppingBag,
  Tag,
  Grid,
  Award,
};

export function CategoryIcon({ icon = 'Package', size = 18 }) {
  const IconComp = ICON_MAP[icon] || Package;
  return <IconComp size={size} aria-hidden="true" />;
}

export function CategoryLogo({
  icon = 'Package',
  logoUrl = '',
  name = '',
  size = 'md',
  active = false,
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = typeof logoUrl === 'string' ? logoUrl.trim() : '';
  const showImg = Boolean(src) && !imgFailed && isSafeImageUrl(src);

  const sizeClass =
    size === 'sm'
      ? 'category-logo-frame is-sm'
      : size === 'lg'
      ? 'category-logo-frame is-lg'
      : 'category-logo-frame';
  const iconSize = size === 'sm' ? 18 : size === 'lg' ? 30 : 24;
  const IconComp = ICON_MAP[icon] || Package;

  return (
    <span className={`${sizeClass} ${active ? 'is-active' : ''}`} aria-hidden="true">
      {showImg ? (
        <ShimmerImage
          variant="overlay"
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      ) : (
        <IconComp size={iconSize} />
      )}
    </span>
  );
}
