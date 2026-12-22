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

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { id } = await params;
  const [settings, product] = await Promise.all([
    getSiteSettings(),
    getProductById(id, { publicOnly: true }),
  ]);
  const siteName = settings?.site_name || 'পাইকারি বাজার';
  if (!product) {
    return { title: `পণ্য পাওয়া যায়নি — ${siteName}` };
  }
  return {
    title: `${product.name} — ${siteName}`,
    description:
      product.short_description ||
      product.description ||
      `${product.name} সরাসরি ক্যাশ অন ডেলিভারিতে অর্ডার করুন।`,
  };
}

export default async function ProductDetailPage({ params }) {
  const { id } = await params;
  const [settings, product] = await Promise.all([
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

  return (
    <>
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
