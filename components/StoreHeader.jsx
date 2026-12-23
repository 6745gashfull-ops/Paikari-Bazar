'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, ShoppingBag, Store, X } from 'lucide-react';
import { AnimatePresence, motion, useAnimationControls } from 'motion/react';
import { useCart } from './CartContext';
import { CartDrawer } from './CartDrawer';
import { HeaderSearchBar } from './HeaderSearchBar';
import { FlashSaleBanner } from './FlashSaleBanner';
import { EASE_EDITORIAL, SPRING_SNAPPY } from './MotionPrimitives';
import { useImageLoaded } from './ShimmerImage';
import { isSafeImageUrl, toBanglaDigits } from '@/lib/commerce';

export function StoreHeader({ settings }) {
  const pathname = usePathname();
  const { summary, openDrawer } = useCart();
  const [menuOpenPath, setMenuOpenPath] = useState(null);
  const mobileMenuOpen = menuOpenPath === pathname;
  const prevCountRef = useRef(null);
  const badgeControls = useAnimationControls();
  const buttonControls = useAnimationControls();

  useEffect(() => {
    const current = summary.itemCount;
    if (prevCountRef.current !== null && current > prevCountRef.current) {
      badgeControls.start({
        scale: [1, 1.55, 0.84, 1.24, 0.94, 1],
        rotate: [0, -10, 8, -4, 0],
        transition: { duration: 0.55, ease: 'easeOut' },
      });
      buttonControls.start({
        scale: [1, 1.07, 0.97, 1.03, 1],
        transition: { duration: 0.42, ease: 'easeOut' },
      });
    }
    prevCountRef.current = current;
  }, [summary.itemCount, badgeControls, buttonControls]);

  const siteName = settings?.site_name || 'পাইকারি বাজার';
  const logoUrl =
    settings?.logo_url && isSafeImageUrl(settings.logo_url) ? settings.logo_url.trim() : '';
  const {
    imgRef: logoImgRef,
    isLoaded: logoLoaded,
    markLoaded: markLogoLoaded,
    markFailed: markLogoFailed,
  } = useImageLoaded(logoUrl);
  const announcement = settings?.header_announcement || '';
  const showAnnouncement = settings?.show_announcement !== false && Boolean(announcement);
  const homeLabel = settings?.nav_home_label || 'হোম';
  const checkoutLabel = settings?.nav_checkout_label || 'চেকআউট';
  const trackLabel = settings?.nav_track_label || 'আমার অর্ডার';
  const referralLabel = settings?.nav_referral_label || 'আমার রেফার';
  const ctaLabel = settings?.header_cta_label || 'ব্যাগ';

  const navItems = [
    { href: '/', label: homeLabel, active: pathname === '/', show: true },
    {
      href: '/checkout',
      label: checkoutLabel,
      active: pathname === '/checkout',
      show: settings?.show_checkout_link !== false,
    },
    {
      href: '/track-order',
      label: trackLabel,
      active: pathname === '/track-order',
      show: settings?.show_track_link !== false,
    },
    {
      href: '/referral-check',
      label: referralLabel,
      active: pathname === '/referral-check',
      show: settings?.show_referral_link !== false,
    },
  ].filter((item) => item.show);

  return (
    <>
      <FlashSaleBanner settings={settings} />
      {showAnnouncement && (
        <div className="announcement-bar">
          <p className="announcement-text">{announcement}</p>
        </div>
      )}
      <header className="site-header">
        <div className="container site-header-inner">
          <Link href="/" className={`brand-wordmark ${logoUrl ? 'has-custom-logo' : ''}`}>
            {logoUrl ? (
              <motion.img
                ref={logoImgRef}
                src={logoUrl}
                alt={siteName}
                className={`brand-logo-full pb-shimmer-inline ${logoLoaded ? 'is-loaded' : ''}`}
                referrerPolicy="no-referrer"
                onLoad={markLogoLoaded}
                onError={markLogoFailed}
                whileHover={{ scale: 1.03 }}
                transition={SPRING_SNAPPY}
              />
            ) : (
              <>
                <motion.span
                  className="brand-mark"
                  aria-hidden="true"
                  whileHover={{ rotate: -3, scale: 1.05 }}
                  transition={SPRING_SNAPPY}
                >
                  <Store size={18} />
                </motion.span>
                <span className="brand-wordmark-text">{siteName}</span>
              </>
            )}
          </Link>

          <nav className="primary-nav" aria-label="প্রধান নেভিগেশন">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-link ${item.active ? 'is-active' : ''}`}
              >
                {item.active && (
                  <motion.span
                    layoutId="header-nav-indicator"
                    className="nav-link-indicator"
                    transition={SPRING_SNAPPY}
                  />
                )}
                <span className="nav-link-text">{item.label}</span>
              </Link>
            ))}
          </nav>

          <div className="header-actions">
            <HeaderSearchBar currency={settings?.currency_symbol || '৳'} />
            <motion.button
              type="button"
              className="header-cta"
              onClick={openDrawer}
              animate={buttonControls}
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_SNAPPY}
              aria-label={`${ctaLabel} খুলুন, মোট ${toBanglaDigits(summary.itemCount)}টি পণ্য`}
            >
              <ShoppingBag size={16} aria-hidden="true" />
              <span>{ctaLabel}</span>
              <motion.span
                className="header-cart-badge tabular"
                animate={badgeControls}
              >
                {toBanglaDigits(summary.itemCount)}
              </motion.span>
            </motion.button>

            <motion.button
              type="button"
              className="mobile-menu-toggle"
              whileTap={{ scale: 0.92 }}
              aria-label={mobileMenuOpen ? 'মেনু বন্ধ করুন' : 'মেনু খুলুন'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMenuOpenPath((prev) => (prev === pathname ? null : pathname))}
            >
              <AnimatePresence mode="wait" initial={false}>
                {mobileMenuOpen ? (
                  <motion.span
                    key="close"
                    initial={{ rotate: -45, opacity: 0 }}
                    animate={{ rotate: 0, opacity: 1 }}
                    exit={{ rotate: 45, opacity: 0 }}
                    transition={{ duration: 0.16 }}
                    style={{ display: 'inline-flex' }}
                  >
                    <X size={18} aria-hidden="true" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="menu"
                    initial={{ rotate: 45, opacity: 0 }}
                    animate={{ rotate: 0, opacity: 1 }}
                    exit={{ rotate: -45, opacity: 0 }}
                    transition={{ duration: 0.16 }}
                    style={{ display: 'inline-flex' }}
                  >
                    <Menu size={18} aria-hidden="true" />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {mobileMenuOpen && (
            <motion.nav
              key="mobile-nav"
              className="mobile-nav-panel"
              aria-label="মোবাইল নেভিগেশন"
              initial={{ height: 0, opacity: 0 }}
              animate={{
                height: 'auto',
                opacity: 1,
                transition: {
                  height: { duration: 0.28, ease: EASE_EDITORIAL },
                  opacity: { duration: 0.2, ease: 'easeOut' },
                },
              }}
              exit={{
                height: 0,
                opacity: 0,
                transition: {
                  height: { duration: 0.24, ease: EASE_EDITORIAL },
                  opacity: { duration: 0.18, ease: 'easeIn', delay: 0.04 },
                },
              }}
            >
              <div className="mobile-nav-list">
                {navItems.map((item, idx) => (
                  <motion.div
                    key={item.href}
                    initial={{ opacity: 0, y: -6 }}
                    animate={{
                      opacity: 1,
                      y: 0,
                      transition: {
                        delay: idx * 0.03,
                        duration: 0.2,
                        ease: EASE_EDITORIAL,
                      },
                    }}
                    exit={{
                      opacity: 1,
                      y: -4,
                      transition: { duration: 0.2, ease: EASE_EDITORIAL },
                    }}
                  >
                    <Link
                      href={item.href}
                      className={`mobile-nav-link ${item.active ? 'is-active' : ''}`}
                      onClick={() => setMenuOpenPath(null)}
                    >
                      {item.active && (
                        <motion.span
                          layoutId="mobile-nav-indicator"
                          className="mobile-nav-indicator"
                          transition={SPRING_SNAPPY}
                        />
                      )}
                      <span className="mobile-nav-link-text">{item.label}</span>
                    </Link>
                  </motion.div>
                ))}
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>
      <CartDrawer settings={settings} />
    </>
  );
}
