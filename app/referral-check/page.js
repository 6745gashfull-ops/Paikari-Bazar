import { StoreHeader } from '@/components/StoreHeader';
import { StoreFooter } from '@/components/StoreFooter';
import { ReferralCheckClient } from '@/components/ReferralCheckClient';
import { getSiteSettings } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const settings = await getSiteSettings();
  const siteName = settings?.site_name || 'পাইকারি বাজার';
  return {
    title: `রেফারেল ব্যালেন্স — ${siteName}`,
    description: `${siteName}-এ আপনার রেফারেল নম্বর দিয়ে কমিশন ও পরিশোধের হিসাব দেখুন।`,
  };
}

export default async function ReferralCheckPage() {
  const settings = await getSiteSettings();
  return (
    <>
      <StoreHeader settings={settings} />
      <ReferralCheckClient settings={settings} />
      <StoreFooter settings={settings} />
    </>
  );
}
