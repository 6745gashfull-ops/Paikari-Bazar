import type { MetadataRoute } from 'next';
import { resolveSiteOrigin } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const origin = await resolveSiteOrigin();
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/categories/', '/products/', '/privacy-policy', '/track-order', '/referral-check'],
        disallow: ['/admin', '/admin/', '/api/', '/checkout'],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
