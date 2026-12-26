import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { OffersGuideView } from '@/components/OffersGuideView';
import { getSiteSettings } from '@/lib/repository';
import { resolveSiteOrigin, serializeJsonLd, toAbsoluteSeoUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const [origin, settings] = await Promise.all([resolveSiteOrigin(), getSiteSettings()]);
  const siteName = settings?.site_name || 'পাইকারি বাজার';
  const pageTitle = settings?.offers_guide_title || 'রেফার ও কুপন সিস্টেম গাইড';
  const title = `${pageTitle} — ${siteName}`;
  const description =
    settings?.offers_guide_subtitle ||
    `${siteName}-এর শতাংশ (%) ভিত্তিক রেফারেল কমিশন ও কুপন ডিসকাউন্ট সিস্টেমের বিস্তারিত নিয়মাবলি।`;
  const ogImage = toAbsoluteSeoUrl(origin, settings?.social_preview_url);

  return {
    title,
    description,
    alternates: { canonical: '/offers-guide' },
    openGraph: {
      title,
      description,
      siteName,
      locale: 'bn_BD',
      type: 'article',
      url: `${origin}/offers-guide`,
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

export default async function OffersGuidePage() {
  const [origin, settings] = await Promise.all([resolveSiteOrigin(), getSiteSettings()]);
  const pageTitle = settings?.offers_guide_title || 'রেফার ও কুপন সিস্টেম গাইড';

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        name: pageTitle,
        description:
          settings?.offers_guide_subtitle ||
          'রেফারেল কমিশন ও কুপন ডিসকাউন্ট সিস্টেমের বিস্তারিত গাইড।',
        url: `${origin}/offers-guide`,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'হোম', item: origin },
          { '@type': 'ListItem', position: 2, name: pageTitle, item: `${origin}/offers-guide` },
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
      <main className="offers-guide-section">
        <div className="container">
          <nav className="breadcrumb" aria-label="ব্রেডক্রাম্ব">
            <Link href="/">হোম</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <span>{pageTitle}</span>
          </nav>

          <OffersGuideView settings={settings} />
        </div>
      </main>
    </>
  );
}
