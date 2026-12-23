import '@fontsource/noto-serif-bengali/400.css';
import '@fontsource/noto-serif-bengali/500.css';
import '@fontsource/noto-serif-bengali/600.css';
import '@fontsource/noto-serif-bengali/700.css';
import '@fontsource/noto-serif-bengali/800.css';
import './globals.css';
import { CartProvider } from '@/components/CartContext';
import { AppMotionProvider } from '@/components/MotionPrimitives';
import { NavigationProgressBar } from '@/components/NavigationProgressBar';
import { StoreShell } from '@/components/StoreShell';
import { StoreHeader } from '@/components/StoreHeader';
import { StoreFooter } from '@/components/StoreFooter';
import { getSiteSettings, listSocialLinks } from '@/lib/repository';
import { resolveSiteOrigin, toAbsoluteSeoUrl } from '@/lib/seo';

export async function generateMetadata() {
  const origin = await resolveSiteOrigin();
  const metadataBase = new URL(origin);
  try {
    const settings = await getSiteSettings();
    const siteName = settings.site_name || 'পাইকারি বাজার';
    const title = siteName;
    const description =
      settings.site_description ||
      'সারা দেশে ক্যাশ অন ডেলিভারিতে মানসম্মত পণ্যের পাইকারি ও খুচরা বাজার।';
    const faviconUrl = toAbsoluteSeoUrl(origin, settings.favicon_url);
    const socialPreviewUrl = toAbsoluteSeoUrl(origin, settings.social_preview_url);

    return {
      metadataBase,
      title,
      description,
      alternates: {
        canonical: '/',
      },
      robots: {
        index: true,
        follow: true,
        googleBot: {
          index: true,
          follow: true,
          'max-image-preview': 'large',
          'max-snippet': -1,
        },
      },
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
        siteName,
        locale: 'bn_BD',
        type: 'website',
        url: origin,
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
      metadataBase,
      title: 'পাইকারি বাজার',
      description: 'সারা দেশে ক্যাশ অন ডেলিভারিতে মানসম্মত পণ্য অর্ডার করুন।',
      alternates: { canonical: '/' },
    };
  }
}

export default async function RootLayout({ children }) {
  const [settings, socialLinks] = await Promise.all([
    getSiteSettings().catch(() => ({ site_name: 'পাইকারি বাজার' })),
    listSocialLinks({ activeOnly: true }).catch(() => []),
  ]);

  return (
    <html lang="bn">
      <body suppressHydrationWarning>
        <NavigationProgressBar />
        <AppMotionProvider>
          <CartProvider>
            <StoreShell
              header={<StoreHeader settings={settings} />}
              footer={<StoreFooter settings={settings} socialLinks={socialLinks} />}
            >
              {children}
            </StoreShell>
          </CartProvider>
        </AppMotionProvider>
      </body>
    </html>
  );
}
