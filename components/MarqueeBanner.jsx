'use client';

import Link from 'next/link';
import { isSafeMarqueeUrl } from '@/lib/commerce';

export function MarqueeBanner({ enabled = true, text = '', url = '' }) {
  const cleanText = String(text || '').trim();
  if (!enabled || !cleanText) return null;

  const rawUrl = String(url || '').trim();
  const safeUrl = rawUrl && isSafeMarqueeUrl(rawUrl) ? rawUrl : '';
  const isExternal = /^https?:\/\//i.test(safeUrl);

  const track = (
    <div className="hero-marquee-track" aria-hidden={false}>
      <div className="hero-marquee-group">
        {Array.from({ length: 4 }).map((_, idx) => (
          <span key={`a-${idx}`} className="hero-marquee-item">
            <span className="hero-marquee-dot" aria-hidden="true">
              ✦
            </span>
            <span>{cleanText}</span>
          </span>
        ))}
      </div>
      <div className="hero-marquee-group" aria-hidden="true">
        {Array.from({ length: 4 }).map((_, idx) => (
          <span key={`b-${idx}`} className="hero-marquee-item">
            <span className="hero-marquee-dot" aria-hidden="true">
              ✦
            </span>
            <span>{cleanText}</span>
          </span>
        ))}
      </div>
    </div>
  );

  return (
    <section className="hero-marquee-bar" aria-label="বিশেষ ঘোষণা ও অফার">
      {safeUrl ? (
        isExternal ? (
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hero-marquee-link"
          >
            {track}
          </a>
        ) : (
          <Link href={safeUrl} className="hero-marquee-link">
            {track}
          </Link>
        )
      ) : (
        <div className="hero-marquee-link is-static">{track}</div>
      )}
    </section>
  );
}
