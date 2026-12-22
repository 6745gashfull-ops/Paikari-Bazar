import { StoreHeader } from '@/components/StoreHeader';
import { StoreFooter } from '@/components/StoreFooter';
import { ReferralCheckClient } from '@/components/ReferralCheckClient';
import { getSiteSettings, listSocialLinks } from '@/lib/repository';
import { resolveSiteOrigin, toAbsoluteSeoUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const [origin, settings] = await Promise.all([resolveSiteOrigin(), getSiteSettings()]);
  const siteName = settings?.site_name || 'পাইকারি বাজার';
  const title = `রেফারেল ব্যালেন্স — ${siteName}`;
  const description = `${siteName}-এ আপনার রেফারেল নম্বর দিয়ে কমিশন ও পরিশোধের হিসাব দেখুন।`;
  const ogImage = toAbsoluteSeoUrl(origin, settings?.social_preview_url);
  return {
    title,
    description,
    alternates: { canonical: '/referral-check' },
    openGraph: {
      title,
      description,
      siteName,
      locale: 'bn_BD',
      type: 'website',
      url: `${origin}/referral-check`,
      ...(ogImage ? { images: [{ url: ogImage, alt: title }] } : {}),
    },
  };
}

export default async function ReferralCheckPage() {
  const [settings, socialLinks] = await Promise.all([
    getSiteSettings(),
    listSocialLinks({ activeOnly: true }),
  ]);
  return (
    <>
      <StoreHeader settings={settings} />
      <ReferralCheckClient settings={settings} />
      <StoreFooter settings={settings} socialLinks={socialLinks} />
    </>
  );
}
