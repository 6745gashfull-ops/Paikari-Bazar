import Link from 'next/link';
import { ArrowLeft, Compass, Home, Search } from 'lucide-react';
import { StoreHeader } from '@/components/StoreHeader';
import { StoreFooter } from '@/components/StoreFooter';
import { PageTitleSync } from '@/components/PageTitleSync';
import { getSiteSettings, listSocialLinks } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: '৪০৪ - পেজটি পাওয়া যায়নি — পাইকারি বাজার',
  robots: { index: false, follow: false },
};

export default async function NotFoundPage() {
  const [settings, socialLinks] = await Promise.all([
    getSiteSettings().catch(() => ({ site_name: 'পাইকারি বাজার' })),
    listSocialLinks({ activeOnly: true }).catch(() => []),
  ]);

  const siteName = settings?.site_name || 'পাইকারি বাজার';
  const title404 = `৪০৪ - পেজটি পাওয়া যায়নি — ${siteName}`;

  return (
    <>
      <PageTitleSync title={title404} />
      <StoreHeader settings={settings} />
      <main className="not-found-section">
        <div className="container">
          <section className="not-found-card" aria-labelledby="not-found-heading">
            <div className="not-found-icon" aria-hidden="true">
              <Compass size={28} />
            </div>
            <div className="not-found-code" aria-hidden="true">
              ৪০৪
            </div>
            <h1 id="not-found-heading" className="not-found-title">
              দুঃখিত, এই পেজটি খুঁজে পাওয়া যায়নি
            </h1>
            <p className="not-found-desc">
              আপনি যে লিংকটি খুঁজছেন তা হয়তো সরানো হয়েছে, নাম পরিবর্তন করা হয়েছে অথবা বর্তমানে সক্রিয় নেই।
              নিচের অপশনগুলো থেকে আপনার পছন্দের পণ্য বা ক্যাটাগরি খুঁজে নিন।
            </p>
            <div className="not-found-actions">
              <Link href="/" className="btn btn-primary">
                <Home size={16} aria-hidden="true" />
                <span>হোম পেজে ফিরে যান</span>
              </Link>
              <Link href="/#categories" className="btn btn-outline">
                <ArrowLeft size={16} aria-hidden="true" />
                <span>ক্যাটাগরি দেখুন</span>
              </Link>
              <Link href="/track-order" className="btn btn-outline">
                <Search size={16} aria-hidden="true" />
                <span>অর্ডার ট্র্যাক করুন</span>
              </Link>
            </div>
          </section>
        </div>
      </main>
      <StoreFooter settings={settings} socialLinks={socialLinks} />
    </>
  );
}
