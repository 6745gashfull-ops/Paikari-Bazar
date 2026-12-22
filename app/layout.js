import { Noto_Serif_Bengali } from 'next/font/google';
import './globals.css';
import { CartProvider } from '@/components/CartContext';
import { AppMotionProvider } from '@/components/MotionPrimitives';
import { getSiteSettings } from '@/lib/repository';

const notoSerifBengali = Noto_Serif_Bengali({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-bengali',
  display: 'swap',
});

export async function generateMetadata() {
  try {
    const settings = await getSiteSettings();
    const title = settings.site_title || 'পাইকারি বাজার';
    const description =
      settings.site_description ||
      'সারা দেশে ক্যাশ অন ডেলিভারিতে মানসম্মত পণ্যের পাইকারি ও খুচরা বাজার।';
    const faviconUrl = (settings.favicon_url || '').trim();
    const socialPreviewUrl = (settings.social_preview_url || '').trim();

    return {
      title,
      description,
      ...(faviconUrl
        ? {
            icons: {
              icon: faviconUrl,
              shortcut: faviconUrl,
              apple: faviconUrl,
            },
          }
        : {}),
      openGraph: {
        title,
        description,
        type: 'website',
        ...(socialPreviewUrl
          ? {
              images: [
                {
                  url: socialPreviewUrl,
                  alt: title,
                },
              ],
            }
          : {}),
      },
      twitter: {
        card: socialPreviewUrl ? 'summary_large_image' : 'summary',
        title,
        description,
        ...(socialPreviewUrl ? { images: [socialPreviewUrl] } : {}),
      },
    };
  } catch {
    return {
      title: 'পাইকারি বাজার — গৃহস্থালি ও অফিস সামগ্রীর বিশ্বস্ত ঠিকানা',
      description: 'সারা দেশে ক্যাশ অন ডেলিভারিতে মানসম্মত পণ্য অর্ডার করুন।',
    };
  }
}

export default function RootLayout({ children }) {
  return (
    <html lang="bn" data-scroll-behavior="smooth" className={notoSerifBengali.variable}>
      <body suppressHydrationWarning>
        <AppMotionProvider>
          <CartProvider>{children}</CartProvider>
        </AppMotionProvider>
      </body>
    </html>
  );
}
