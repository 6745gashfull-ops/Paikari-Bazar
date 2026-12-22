import { notFound } from 'next/navigation';
import { StoreHeader } from '@/components/StoreHeader';
import { StoreFooter } from '@/components/StoreFooter';
import { ProductDetailClient } from '@/components/ProductDetailClient';
import {
  getProductById,
  getSiteSettings,
  listProductReviews,
  listProducts,
  listSocialLinks,
  sanitizePublicProduct,
} from '@/lib/repository';
import { resolveSiteOrigin, serializeJsonLd, toAbsoluteSeoUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { id } = await params;
  const [origin, settings, product] = await Promise.all([
    resolveSiteOrigin(),
    getSiteSettings(),
    getProductById(id, { publicOnly: true }),
  ]);
  const siteName = settings?.site_name || 'পাইকারি বাজার';
  if (!product || product.is_active === false) {
    return {
      title: `পণ্য পাওয়া যায়নি — ${siteName}`,
      robots: { index: false, follow: false },
    };
  }
  const title = `${product.name} — ${siteName}`;
  const description =
    product.short_description ||
    product.description ||
    `${product.name} সরাসরি ক্যাশ অন ডেলিভারিতে অর্ডার করুন।`;
  const canonicalPath = `/products/${encodeURIComponent(String(product.slug || product.id))}`;
  const productImg = toAbsoluteSeoUrl(
    origin,
    product.image_url || settings?.social_preview_url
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
      ...(productImg ? { images: [{ url: productImg, alt: product.name }] } : {}),
    },
    twitter: {
      card: productImg ? 'summary_large_image' : 'summary',
      title,
      description,
      ...(productImg ? { images: [productImg] } : {}),
    },
  };
}

export default async function ProductDetailPage({ params }) {
  const { id } = await params;
  const [origin, settings, product] = await Promise.all([
    resolveSiteOrigin(),
    getSiteSettings(),
    getProductById(id, { publicOnly: true }),
  ]);

  if (!product || product.is_active === false) {
    notFound();
  }

  const [categoryProducts, reviewData, socialLinks] = await Promise.all([
    listProducts({
      categoryId: product.category_id,
      includeInactive: false,
      sort: 'featured',
      publicOnly: true,
    }),
    listProductReviews(product.id),
    listSocialLinks({ activeOnly: true }),
  ]);
  let relatedProducts = categoryProducts.filter((p) => Number(p.id) !== Number(product.id));
  if (relatedProducts.length < 3) {
    const allProducts = await listProducts({ includeInactive: false, sort: 'featured', publicOnly: true });
    const seen = new Set([Number(product.id), ...relatedProducts.map((r) => Number(r.id))]);
    for (const candidate of allProducts) {
      if (!seen.has(Number(candidate.id))) {
        relatedProducts.push(candidate);
        seen.add(Number(candidate.id));
      }
      if (relatedProducts.length >= 3) break;
    }
  } else {
    relatedProducts = relatedProducts.slice(0, 3);
  }

  const productUrl = `${origin}/products/${encodeURIComponent(String(product.slug || product.id))}`;
  const productImg = toAbsoluteSeoUrl(origin, product.image_url);
  const reviewCount = Number(reviewData?.summary?.count || 0);
  const reviewAvg = Number(reviewData?.summary?.average || 0);

  const breadcrumbItems = [
    { '@type': 'ListItem', position: 1, name: 'হোম', item: origin },
  ];
  if (product.category_name && product.category_slug) {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 2,
      name: product.category_name,
      item: `${origin}/categories/${encodeURIComponent(product.category_slug)}`,
    });
  }
  breadcrumbItems.push({
    '@type': 'ListItem',
    position: breadcrumbItems.length + 1,
    name: product.name,
    item: productUrl,
  });

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product',
        name: product.name,
        description:
          product.short_description ||
          product.description ||
          `${product.name} — ${settings?.site_name || 'পাইকারি বাজার'}`,
        sku: product.sku || `PB-${product.id}`,
        ...(productImg ? { image: [productImg] } : {}),
        ...(product.category_name ? { category: product.category_name } : {}),
        offers: {
          '@type': 'Offer',
          url: productUrl,
          priceCurrency: 'BDT',
          price: Number(product.price || 0),
          availability:
            Number(product.stock || 0) > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
        },
        ...(reviewCount > 0 && reviewAvg > 0
          ? {
              aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: reviewAvg,
                reviewCount,
              },
            }
          : {}),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbItems,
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
      <ProductDetailClient
        product={sanitizePublicProduct(product)}
        relatedProducts={relatedProducts.map(sanitizePublicProduct)}
        settings={settings}
        socialLinks={socialLinks}
        initialReviews={reviewData.reviews}
        initialReviewSummary={reviewData.summary}
      />
      <StoreFooter settings={settings} socialLinks={socialLinks} />
    </>
  );
}
