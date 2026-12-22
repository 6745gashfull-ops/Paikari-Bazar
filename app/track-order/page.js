import { StoreHeader } from '@/components/StoreHeader';
import { StoreFooter } from '@/components/StoreFooter';
import { TrackOrderClient } from '@/components/TrackOrderClient';
import { getSiteSettings } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const settings = await getSiteSettings();
  const siteName = settings?.site_name || 'পাইকারি বাজার';
  return {
    title: `অর্ডার ট্র্যাক — ${siteName}`,
    description: `${siteName}-এ আপনার মোবাইল নম্বর দিয়ে অর্ডারের বর্তমান অবস্থা জানুন।`,
  };
}

export default async function TrackOrderPage() {
  const settings = await getSiteSettings();
  return (
    <>
      <StoreHeader settings={settings} />
      <TrackOrderClient settings={settings} />
      <StoreFooter settings={settings} />
    </>
  );
}
