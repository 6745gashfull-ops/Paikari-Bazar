import Link from 'next/link';
import { ChevronRight, ShieldCheck } from 'lucide-react';
import { StoreHeader } from '@/components/StoreHeader';
import { StoreFooter } from '@/components/StoreFooter';
import { PrivacyPolicyContent } from '@/components/PrivacyPolicyContent';
import { getSiteSettings, listSocialLinks } from '@/lib/repository';
import { resolveSiteOrigin, toAbsoluteSeoUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const [origin, settings] = await Promise.all([resolveSiteOrigin(), getSiteSettings()]);
  const siteName = settings?.site_name || 'পাইকারি বাজার';
  const title = `প্রাইভেসি ও পলিসি — ${siteName}`;
  const description = `${siteName} এর গোপনীয়তা নীতিমালা, ব্যক্তিগত তথ্যের নিরাপত্তা এবং রিটার্ন নীতি।`;
  const ogImage = toAbsoluteSeoUrl(origin, settings?.social_preview_url);
  return {
    title,
    description,
    alternates: { canonical: '/privacy-policy' },
    openGraph: {
      title,
      description,
      siteName,
      locale: 'bn_BD',
      type: 'article',
      url: `${origin}/privacy-policy`,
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

export default async function PrivacyPolicyPage() {
  const [settings, socialLinks] = await Promise.all([
    getSiteSettings(),
    listSocialLinks({ activeOnly: true }),
  ]);

  return (
    <>
      <StoreHeader settings={settings} />
      <main className="policy-page-section">
        <div className="container">
          <nav className="breadcrumb" aria-label="ব্রেডক্রাম্ব">
            <Link href="/">হোম</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <span>প্রাইভেসি ও পলিসি</span>
          </nav>

          <div className="policy-card">
            <header className="policy-card-header">
              <span className="policy-header-icon" aria-hidden="true">
                <ShieldCheck size={24} />
              </span>
              <div>
                <h1 className="policy-page-title">প্রাইভেসি ও পলিসি</h1>
                <p className="policy-page-subtitle">
                  {settings?.site_name || 'পাইকারি বাজার'} — গ্রাহকের গোপনীয়তা ও তথ্যের সুরক্ষা নীতিমালা
                </p>
              </div>
            </header>

            <PrivacyPolicyContent content={settings?.privacy_policy || ''} />
          </div>
        </div>
      </main>
      <StoreFooter settings={settings} socialLinks={socialLinks} />
    </>
  );
}
