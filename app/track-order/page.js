import { StoreHeader } from '@/components/StoreHeader';
import { StoreFooter } from '@/components/StoreFooter';
import { TrackOrderClient } from '@/components/TrackOrderClient';
import { getSiteSettings, listSocialLinks } from '@/lib/repository';
import { resolveSiteOrigin, toAbsoluteSeoUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const [origin, settings] = await Promise.all([resolveSiteOrigin(), getSiteSettings()]);
  const siteName = settings?.site_name || 'পাইকারি বাজার';
  const title = `অর্ডার ট্র্যাক — ${siteName}`;
  const description = `${siteName}-এ আপনার মোবাইল নম্বর দিয়ে অর্ডারের বর্তমান অবস্থা জানুন।`;
  const ogImage = toAbsoluteSeoUrl(origin, settings?.social_preview_url);
  return {
    title,
    description,
    alternates: { canonical: '/track-order' },
    openGraph: {
      title,
      description,
      siteName,
      locale: 'bn_BD',
      type: 'website',
      url: `${origin}/track-order`,
      ...(ogImage ? { images: [{ url: ogImage, alt: title }] } : {}),
    },
  };
}

export default async function TrackOrderPage() {
  const [settings, socialLinks] = await Promise.all([
    getSiteSettings(),
    listSocialLinks({ activeOnly: true }),
  ]);
  return (
    <>
      <StoreHeader settings={settings} />
      <TrackOrderClient settings={settings} />
      <StoreFooter settings={settings} socialLinks={socialLinks} />
    </>
  );
}
