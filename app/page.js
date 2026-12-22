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

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [settings, categories, rawProducts, heroSlides, featuredReviews, socialLinks] =
    await Promise.all([
      getSiteSettings(),
      listCategoriesWithSubcategories(),
      listProducts({ includeInactive: false, sort: 'featured', publicOnly: true }),
      listHeroSlides(),
      listFeaturedReviews(12),
      listSocialLinks({ activeOnly: true }),
    ]);
  const products = rawProducts.map(sanitizePublicProduct);

  return (
    <>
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
