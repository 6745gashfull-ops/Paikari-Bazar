import { StoreHeader } from '@/components/StoreHeader';
import { StoreFooter } from '@/components/StoreFooter';
import { StorefrontClient } from '@/components/StorefrontClient';
import {
  getSiteSettings,
  listCategoriesWithSubcategories,
  listFeaturedReviews,
  listHeroSlides,
  listProducts,
  listSocialLinks,
  sanitizePublicProduct,
} from '@/lib/repository';
import { resolveSiteOrigin, serializeJsonLd, toAbsoluteSeoUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const [origin, settings] = await Promise.all([resolveSiteOrigin(), getSiteSettings()]);
  const siteName = settings?.site_name || 'পাইকারি বাজার';
  const title = settings?.site_title || siteName;
  const description =
    settings?.site_description ||
    'সারা দেশে ক্যাশ অন ডেলিভারিতে মানসম্মত পণ্যের পাইকারি ও খুচরা বাজার।';
  const socialPreviewUrl = toAbsoluteSeoUrl(origin, settings?.social_preview_url);

  return {
    title,
    description,
    alternates: { canonical: '/' },
    openGraph: {
      title,
      description,
      siteName,
      locale: 'bn_BD',
      type: 'website',
      url: origin,
      ...(socialPreviewUrl ? { images: [{ url: socialPreviewUrl, alt: title }] } : {}),
    },
    twitter: {
      card: socialPreviewUrl ? 'summary_large_image' : 'summary',
      title,
      description,
      ...(socialPreviewUrl ? { images: [socialPreviewUrl] } : {}),
    },
  };
}

export default async function HomePage() {
  const [origin, settings, categories, rawProducts, heroSlides, featuredReviews, socialLinks] =
    await Promise.all([
      resolveSiteOrigin(),
      getSiteSettings(),
      listCategoriesWithSubcategories(),
      listProducts({ includeInactive: false, sort: 'featured', publicOnly: true }),
      listHeroSlides(),
      listFeaturedReviews(12),
      listSocialLinks({ activeOnly: true }),
    ]);
  const products = rawProducts.map(sanitizePublicProduct);

  const siteName = settings?.site_name || 'পাইকারি বাজার';
  const siteDesc =
    settings?.site_description ||
    'সারা দেশে ক্যাশ অন ডেলিভারিতে মানসম্মত পণ্যের পাইকারি ও খুচরা বাজার।';
  const logoUrl = toAbsoluteSeoUrl(origin, settings?.logo_url);
  const sameAs = socialLinks
    .map((l) => String(l?.url || '').trim())
    .filter((u) => u.startsWith('https://') || u.startsWith('http://'));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Store',
        name: siteName,
        description: siteDesc,
        url: origin,
        ...(logoUrl ? { logo: logoUrl, image: logoUrl } : {}),
        ...(settings?.contact_phone ? { telephone: settings.contact_phone } : {}),
        ...(sameAs.length > 0 ? { sameAs } : {}),
      },
      {
        '@type': 'WebSite',
        name: siteName,
        url: origin,
        inLanguage: 'bn-BD',
        potentialAction: {
          '@type': 'SearchAction',
          target: `${origin}/?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      ...(categories.length > 0
        ? [
            {
              '@type': 'ItemList',
              name: `${siteName} ক্যাটাগরি তালিকা`,
              itemListElement: categories.map((cat, idx) => ({
                '@type': 'ListItem',
                position: idx + 1,
                name: cat.name,
                url: `${origin}/categories/${encodeURIComponent(cat.slug)}`,
              })),
            },
          ]
        : []),
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <StoreHeader settings={settings} />
      <StorefrontClient
        initialProducts={products}
        categories={categories}
        settings={settings}
        heroSlides={heroSlides}
        featuredReviews={featuredReviews}
      />
      <StoreFooter settings={settings} socialLinks={socialLinks} />
    </>
  );
}
