'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';

export function useImageLoaded(src) {
  const [loadedSrc, setLoadedSrc] = useState('');
  const [failedSrc, setFailedSrc] = useState('');
  const imgRef = useRef(null);

  const normalizedSrc = typeof src === 'string' ? src.trim() : '';
  const isLoaded =
    !normalizedSrc || loadedSrc === normalizedSrc || failedSrc === normalizedSrc;

  useEffect(() => {
    const el = imgRef.current;
    if (!el || !normalizedSrc || !el.complete) return;
    let cancelled = false;
    if (el.naturalWidth > 0) {
      Promise.resolve().then(() => {
        if (!cancelled) setLoadedSrc(normalizedSrc);
      });
    } else {
      Promise.resolve().then(() => {
        if (!cancelled) setFailedSrc(normalizedSrc);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [normalizedSrc]);

  const markLoaded = useCallback(() => {
    if (normalizedSrc) setLoadedSrc(normalizedSrc);
  }, [normalizedSrc]);

  const markFailed = useCallback(() => {
    if (normalizedSrc) setFailedSrc(normalizedSrc);
  }, [normalizedSrc]);

  return { imgRef, isLoaded, markLoaded, markFailed };
}

export function ShimmerImage({
  src,
  alt = '',
  className = '',
  variant = 'inline',
  onLoad,
  onError,
  ...rest
}) {
  const { imgRef, isLoaded, markLoaded, markFailed } = useImageLoaded(src);

  const handleLoad = useCallback(
    (e) => {
      markLoaded();
      if (typeof onLoad === 'function') onLoad(e);
    },
    [markLoaded, onLoad]
  );

  const handleError = useCallback(
    (e) => {
      markFailed();
      if (typeof onError === 'function') onError(e);
    },
    [markFailed, onError]
  );

  if (variant === 'overlay') {
    return (
      <>
        <span
          className={`pb-shimmer-layer pb-shimmer-surface ${isLoaded ? 'is-hidden' : ''}`}
          aria-hidden="true"
        />
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          className={`${className} pb-shimmer-img ${isLoaded ? 'is-loaded' : ''}`.trim()}
          onLoad={handleLoad}
          onError={handleError}
          {...rest}
        />
      </>
    );
  }

  return (
    <img
      ref={imgRef}
      src={src}
      alt={alt}
      className={`${className} pb-shimmer-inline ${isLoaded ? 'is-loaded' : ''}`.trim()}
      onLoad={handleLoad}
      onError={handleError}
      {...rest}
    />
  );
}

export function ShimmerNextImage({
  src,
  alt = '',
  className = '',
  onLoad,
  onError,
  ...rest
}) {
  const { imgRef, isLoaded, markLoaded, markFailed } = useImageLoaded(src);

  const handleLoad = useCallback(
    (e) => {
      markLoaded();
      if (typeof onLoad === 'function') onLoad(e);
    },
    [markLoaded, onLoad]
  );

  const handleError = useCallback(
    (e) => {
      markFailed();
      if (typeof onError === 'function') onError(e);
    },
    [markFailed, onError]
  );

  return (
    <>
      <span
        className={`pb-shimmer-layer pb-shimmer-surface ${isLoaded ? 'is-hidden' : ''}`}
        aria-hidden="true"
      />
      <Image
        ref={imgRef}
        src={src}
        alt={alt}
        className={`${className} pb-shimmer-img ${isLoaded ? 'is-loaded' : ''}`.trim()}
        onLoad={handleLoad}
        onError={handleError}
        {...rest}
      />
    </>
  );
}
