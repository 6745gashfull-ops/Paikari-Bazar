import { StoreHeader } from '@/components/StoreHeader';
import { StoreFooter } from '@/components/StoreFooter';
import { CheckoutClient } from '@/components/CheckoutClient';
import { getSiteSettings, listSocialLinks } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const settings = await getSiteSettings();
  return {
    title: `চেকআউট — ${settings?.site_name || 'পাইকারি বাজার'}`,
    description: 'কোনো অ্যাকাউন্ট ছাড়াই ক্যাশ অন ডেলিভারিতে অর্ডার সম্পন্ন করুন।',
    robots: { index: false, follow: false },
  };
}

export default async function CheckoutPage() {
  const [settings, socialLinks] = await Promise.all([
    getSiteSettings(),
    listSocialLinks({ activeOnly: true }),
  ]);
  return (
    <>
      <StoreHeader settings={settings} />
      <CheckoutClient settings={settings} />
      <StoreFooter settings={settings} socialLinks={socialLinks} />
    </>
  );
}
