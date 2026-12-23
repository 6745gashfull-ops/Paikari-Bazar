'use client';

import { useState } from 'react';
import { ShimmerNextImage } from './ShimmerImage';
import { isSafeImageUrl } from '@/lib/commerce';

export function ProductVisual({
  product,
  sizes = '(max-width: 720px) 100vw, 33vw',
  className = 'product-card-img',
  compact = false,
  priority = false,
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = typeof product?.image_url === 'string' ? product.image_url.trim() : '';
  const showPhoto = Boolean(src) && !imgFailed && isSafeImageUrl(src);

  if (showPhoto) {
    return (
      <ShimmerNextImage
        src={src}
        alt={product?.name || 'পণ্যের ছবি'}
        fill
        priority={priority}
        sizes={sizes}
        className={className}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <div className="monograph-plate" aria-label={product?.name || 'পাইকারি বাজার পণ্য'}>
      <div className="monograph-book">
        <span className="monograph-book-kicker">
          {compact ? 'পাইকারি' : product?.category_name || 'পাইকারি বাজার'}
        </span>
        {!compact && (
          <div>
            <div className="monograph-book-rule" />
            <div className="monograph-book-title">{product?.name || 'নতুন পণ্য'}</div>
          </div>
        )}
        <span className="monograph-book-sku">{compact ? '' : product?.sku || ''}</span>
      </div>
    </div>
  );
}
