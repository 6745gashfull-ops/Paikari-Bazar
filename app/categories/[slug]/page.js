import { notFound } from 'next/navigation';
import { StoreHeader } from '@/components/StoreHeader';
import { StoreFooter } from '@/components/StoreFooter';
import { CategoryPageClient } from '@/components/CategoryPageClient';
import {
  getCategoryBySlug,
  getSiteSettings,
  listCategoriesWithSubcategories,
  listProducts,
  sanitizePublicProduct,
} from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const [settings, category] = await Promise.all([
    getSiteSettings(),
    getCategoryBySlug(slug),
  ]);
  const siteName = settings?.site_name || 'পাইকারি বাজার';
  if (!category) {
    return { title: `ক্যাটাগরি পাওয়া যায়নি — ${siteName}` };
  }
  return {
    title: `${category.name} — ${siteName}`,
    description: category.description || `${siteName}-এর ${category.name} সংগ্রহ।`,
  };
}

export default async function CategoryPage({ params }) {
  const { slug } = await params;
  const [settings, category, allCategories] = await Promise.all([
    getSiteSettings(),
    getCategoryBySlug(slug),
    listCategoriesWithSubcategories(),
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

  return (
    <>
      <StoreHeader settings={settings} />
      <CategoryPageClient
        category={category}
        initialProducts={products}
        allCategories={allCategories}
        settings={settings}
      />
      <StoreFooter settings={settings} />
    </>
  );
}
