import type { MetadataRoute } from 'next';
import { isSystemAllCategory } from '@/lib/commerce';
import { listCategoriesWithSubcategories, listProducts } from '@/lib/repository';
import { resolveSiteOrigin, toAbsoluteSeoUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [origin, categories, products] = await Promise.all([
    resolveSiteOrigin(),
    listCategoriesWithSubcategories(),
    listProducts({ includeInactive: false, sort: 'newest', publicOnly: true }),
  ]);

  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    {
      url: `${origin}/`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${origin}/products`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.95,
    },
    {
      url: `${origin}/privacy-policy`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${origin}/track-order`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.4,
    },
    {
      url: `${origin}/referral-check`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.4,
    },
    {
      url: `${origin}/offers-guide`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.65,
    },
  ];

  for (const cat of categories || []) {
    if (!cat?.slug || isSystemAllCategory(cat)) continue;
    const encodedSlug = encodeURIComponent(String(cat.slug));
    const catLastMod = cat.created_at ? new Date(cat.created_at) : now;
    entries.push({
      url: `${origin}/categories/${encodedSlug}`,
      lastModified: catLastMod,
      changeFrequency: 'daily',
      priority: 0.85,
    });

    const subs = Array.isArray(cat.subcategories) ? cat.subcategories : [];
    for (const sub of subs) {
      if (!sub?.id) continue;
      const subParam = encodeURIComponent(String(sub.slug || sub.id));
      entries.push({
        url: `${origin}/categories/${encodedSlug}?sub=${subParam}`,
        lastModified: sub.created_at ? new Date(sub.created_at) : catLastMod,
        changeFrequency: 'daily',
        priority: 0.75,
      });
    }
  }

  for (const prod of products || []) {
    if (!prod?.id) continue;
    const prodPath = encodeURIComponent(String(prod.slug || prod.id));
    const absImage = toAbsoluteSeoUrl(origin, prod.image_url);
    const updated = prod.updated_at || prod.created_at;
    entries.push({
      url: `${origin}/products/${prodPath}`,
      lastModified: updated ? new Date(updated) : now,
      changeFrequency: 'daily',
      priority: 0.9,
      ...(absImage ? { images: [absImage] } : {}),
    });
  }

  return entries;
}
