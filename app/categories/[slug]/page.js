import { notFound } from 'next/navigation';
import { StoreHeader } from '@/components/StoreHeader';
import { StoreFooter } from '@/components/StoreFooter';
import { CategoryPageClient } from '@/components/CategoryPageClient';
import {
  getCategoryBySlug,
  getSiteSettings,
  listCategoriesWithSubcategories,
  listProducts,
  listSocialLinks,
  sanitizePublicProduct,
} from '@/lib/repository';
import { resolveSiteOrigin, serializeJsonLd, toAbsoluteSeoUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params, searchParams }) {
  const [{ slug }, resolvedSearch, origin, settings, category] = await Promise.all([
    params,
    searchParams,
    resolveSiteOrigin(),
    getSiteSettings(),
    getCategoryBySlug((await params).slug),
  ]);
  const siteName = settings?.site_name || 'পাইকারি বাজার';
  if (!category) {
    return {
      title: `ক্যাটাগরি পাওয়া যায়নি — ${siteName}`,
      robots: { index: false, follow: false },
    };
  }
  const rawSubParam = String(resolvedSearch?.sub || '').trim().toLowerCase();
  const subParamNum = Number(rawSubParam);
  const matchedSub = rawSubParam
    ? (category.subcategories || []).find(
        (s) =>
          (Number.isInteger(subParamNum) && subParamNum > 0 && Number(s.id) === subParamNum) ||
          String(s.slug || '').toLowerCase() === rawSubParam
      )
    : null;

  const title = matchedSub
    ? `${matchedSub.name} (${category.name}) — ${siteName}`
    : `${category.name} — ${siteName}`;
  const description =
    category.description ||
    `${siteName}-এর ${matchedSub ? `${matchedSub.name} ও ${category.name}` : category.name} সংগ্রহ।`;
  const canonicalPath = `/categories/${encodeURIComponent(category.slug)}`;
  const ogImage = toAbsoluteSeoUrl(
    origin,
    matchedSub?.logo_url || category.logo_url || settings?.social_preview_url
  );

  return {
    title,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      title,
      description,
      siteName,
      locale: 'bn_BD',
      type: 'website',
      url: `${origin}${canonicalPath}`,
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

export default async function CategoryPage({ params, searchParams }) {
  const [{ slug }, resolvedSearch] = await Promise.all([params, searchParams]);
  const [origin, settings, category, allCategories, socialLinks] = await Promise.all([
    resolveSiteOrigin(),
    getSiteSettings(),
    getCategoryBySlug(slug),
    listCategoriesWithSubcategories(),
    listSocialLinks({ activeOnly: true }),
  ]);

  if (!category) {
    notFound();
  }

  const rawProducts = await listProducts({
    categoryId: category.id,
    includeInactive: false,
    sort: 'featured',
    publicOnly: true,
  });
  const products = rawProducts.map(sanitizePublicProduct);

  const rawSubParam = String(resolvedSearch?.sub || '').trim().toLowerCase();
  const subParamNum = Number(rawSubParam);
  const matchedSubForInitial = rawSubParam
    ? (category.subcategories || []).find(
        (s) =>
          (Number.isInteger(subParamNum) && subParamNum > 0 && Number(s.id) === subParamNum) ||
          String(s.slug || '').toLowerCase() === rawSubParam
      )
    : null;
  const initialSubId = matchedSubForInitial ? Number(matchedSubForInitial.id) : null;

  const categoryUrl = `${origin}/categories/${encodeURIComponent(category.slug)}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: category.name,
        description:
          category.description || `${category.name} ক্যাটাগরির সকল পণ্য সংগ্রহ।`,
        url: categoryUrl,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'হোম', item: origin },
          { '@type': 'ListItem', position: 2, name: category.name, item: categoryUrl },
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
      <StoreHeader settings={settings} />
      <CategoryPageClient
        category={category}
        initialProducts={products}
        allCategories={allCategories}
        settings={settings}
        initialSubId={initialSubId}
      />
      <StoreFooter settings={settings} socialLinks={socialLinks} />
    </>
  );
}
