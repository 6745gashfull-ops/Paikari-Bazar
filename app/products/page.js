import { AllProductsClient } from '@/components/AllProductsClient';
import { getSiteSettings, listProducts, sanitizePublicProduct } from '@/lib/repository';
import { resolveSiteOrigin, serializeJsonLd, toAbsoluteSeoUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const [origin, settings] = await Promise.all([resolveSiteOrigin(), getSiteSettings()]);
  const siteName = settings?.site_name || 'পাইকারি বাজার';
  const title = `সকল পণ্য — ${siteName}`;
  const description = `${siteName}-এর সব ক্যাটাগরি ও সাব-ক্যাটাগরির সকল পণ্য এক জায়গায় দেখুন এবং দাম অনুযায়ী পছন্দ করুন।`;
  const ogImage = toAbsoluteSeoUrl(origin, settings?.social_preview_url);

  return {
    title,
    description,
    alternates: { canonical: '/products' },
    openGraph: {
      title,
      description,
      siteName,
      locale: 'bn_BD',
      type: 'website',
      url: `${origin}/products`,
      ...(ogImage ? { images: [{ url: ogImage, alt: title }] } : {}),
    },
    twitter: {
      card: ogImage ? 'summary_large_image' : 'summary',
      title,
      description,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
  };
}

export default async function AllProductsPage() {
  const [origin, settings, rawProducts] = await Promise.all([
    resolveSiteOrigin(),
    getSiteSettings(),
    listProducts({ includeInactive: false, sort: 'featured', publicOnly: true }),
  ]);

  const products = rawProducts.map(sanitizePublicProduct);
  const siteName = settings?.site_name || 'পাইকারি বাজার';
  const pageUrl = `${origin}/products`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: `সকল পণ্য — ${siteName}`,
        description: `${siteName}-এর সব ক্যাটাগরি ও সাব-ক্যাটাগরির সকল পণ্য তালিকা।`,
        url: pageUrl,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'হোম', item: origin },
          { '@type': 'ListItem', position: 2, name: 'সকল পণ্য', item: pageUrl },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <AllProductsClient initialProducts={products} settings={settings} />
    </>
  );
}
