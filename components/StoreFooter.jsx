import Link from 'next/link';
import { Store } from 'lucide-react';
import { WhatsAppFloat } from './WhatsAppFloat';
import { ShimmerImage } from './ShimmerImage';
import { listSocialLinks } from '@/lib/repository';
import { isSafeImageUrl } from '@/lib/commerce';

export async function StoreFooter({ settings, socialLinks }) {
  const activeSocials = Array.isArray(socialLinks)
    ? socialLinks
    : await listSocialLinks({ activeOnly: true }).catch(() => []);

  const siteName = settings?.site_name || 'পাইকারি বাজার';
  const logoUrl =
    settings?.logo_url && isSafeImageUrl(settings.logo_url) ? settings.logo_url.trim() : '';
  const about =
    settings?.footer_about ||
    'পাইকারি বাজার থেকে সরাসরি মানসম্মত গৃহস্থালি ও অফিস সামগ্রী সারা দেশে ক্যাশ অন ডেলিভারিতে সংগ্রহ করুন।';
  const copyright = settings?.footer_copyright || '© ২০২৬ পাইকারি বাজার। সর্বস্বত্ব সংরক্ষিত।';
  const phone = settings?.contact_phone || '০১৭০০-০০০০০০';
  const address = settings?.contact_address || 'চকবাজার ও গুলশান ডিস্ট্রিবিউশন সেন্টার, ঢাকা';
  const deliveryNote =
    settings?.delivery_note || 'ঢাকার ভিতরে ২৪–৪৮ ঘণ্টা ও ঢাকার বাইরে ৩–৫ কার্যদিবসে ডেলিভারি।';

  return (
    <>
      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <Link href="/" className={`footer-brand-row ${logoUrl ? 'has-custom-logo' : ''}`}>
                {logoUrl ? (
                  <span className="footer-logo-plate">
                    <ShimmerImage
                      src={logoUrl}
                      alt={siteName}
                      className="footer-logo-full"
                      referrerPolicy="no-referrer"
                    />
                  </span>
                ) : (
                  <>
                    <span className="brand-mark">
                      <Store size={17} aria-hidden="true" />
                    </span>
                    <h3 className="footer-heading" style={{ margin: 0 }}>{siteName}</h3>
                  </>
                )}
              </Link>
              <p style={{ margin: '10px 0 8px 0', maxWidth: '42ch', lineHeight: 1.6 }}>{about}</p>
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--ink-muted)' }}>{deliveryNote}</p>
            </div>

            <div>
              <h3 className="footer-heading">প্রয়োজনীয় লিঙ্ক</h3>
              <div className="footer-links-col">
                <Link href="/">হোম পেজ</Link>
                <Link href="/#categories">সকল ক্যাটাগরি</Link>
                <Link href="/track-order">অর্ডার ট্র্যাক করুন</Link>
                <Link href="/referral-check">রেফারেল ব্যালেন্স চেক</Link>
                <Link href="/offers-guide">রেফার ও কুপন গাইড</Link>
                <Link href="/checkout">চেকআউট</Link>
                <Link href="/privacy-policy">প্রাইভেসি ও পলিসি</Link>
              </div>
            </div>

            <div>
              <h3 className="footer-heading">যোগাযোগ</h3>
              <div className="footer-links-col">
                <span>ফোন: {phone}</span>
                <span>{address}</span>
                <span>পেমেন্ট: ক্যাশ অন ডেলিভারি</span>
              </div>
            </div>
          </div>

          <div className="footer-bottom">
            <span>{copyright}</span>
            <span>ক্যাশ অন ডেলিভারি · সরাসরি পাইকারি অর্ডার</span>
          </div>
        </div>
      </footer>
      <WhatsAppFloat socialLinks={activeSocials} />
    </>
  );
}
