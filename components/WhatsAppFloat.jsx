'use client';

import { useEffect, useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { SOCIAL_PLATFORM_MAP, isSafeImageUrl } from '@/lib/commerce';
import { SocialIcon } from './SocialIcon';
import { EASE_EDITORIAL } from './MotionPrimitives';

export const OPEN_SOCIAL_FLOAT_EVENT = 'paikari:open-social-float';

export function WhatsAppFloat({ socialLinks = [] }) {
  const [open, setOpen] = useState(false);

  const activeSocials = Array.isArray(socialLinks)
    ? socialLinks.filter((s) => s && s.is_active !== false && s.url)
    : [];

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => {
    const handleOpenRequest = () => setOpen(true);
    window.addEventListener(OPEN_SOCIAL_FLOAT_EVENT, handleOpenRequest);
    return () => window.removeEventListener(OPEN_SOCIAL_FLOAT_EVENT, handleOpenRequest);
  }, []);

  if (activeSocials.length === 0) return null;

  return (
    <div className="floating-social-stack no-print" aria-label="সোশ্যাল মিডিয়া যোগাযোগ">
      <div className="floating-social-trigger">
        <div className="floating-social-anchor">
          <AnimatePresence>
            {open && (
              <motion.div
                id="floating-social-menu"
                className="floating-social-menu"
                role="menu"
                aria-label="যোগাযোগের মাধ্যম"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 12 }}
                transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
              >
                {activeSocials.map((social, idx) => {
                  const meta = SOCIAL_PLATFORM_MAP[social.platform] || {
                    color: '#52087f',
                    label: social.label,
                  };
                  const label = social.label || meta.label || 'যোগাযোগ';
                  const isExternal = /^https?:\/\//i.test(social.url);
                  const hasCustomIcon = Boolean(
                    String(social.icon_url || '').trim() && isSafeImageUrl(social.icon_url)
                  );
                  const reverseDelay = Math.min((activeSocials.length - 1 - idx) * 0.04, 0.16);
                  return (
                    <motion.a
                      key={social.id}
                      href={social.url}
                      target={isExternal ? '_blank' : undefined}
                      rel={isExternal ? 'noopener noreferrer' : undefined}
                      role="menuitem"
                      className="floating-social-item"
                      style={{ '--social-color': meta.color }}
                      aria-label={label}
                      title={label}
                      initial={{ opacity: 0, y: 16, scale: 0.92 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 12, scale: 0.92 }}
                      transition={{
                        duration: 0.2,
                        delay: open ? reverseDelay : 0,
                        ease: EASE_EDITORIAL,
                      }}
                    >
                      <span
                        className={`floating-social-icon-wrap ${hasCustomIcon ? 'has-custom-icon' : ''}`}
                        aria-hidden="true"
                      >
                        <SocialIcon
                          platform={social.platform}
                          iconUrl={social.icon_url}
                          size={16}
                        />
                      </span>
                      <span className="floating-social-label">{label}</span>
                    </motion.a>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>

          <button
            type="button"
            className={`floating-social-toggle ${open ? 'is-open' : ''}`}
            aria-expanded={open}
            aria-controls="floating-social-menu"
            aria-label={open ? 'যোগাযোগ মেনু বন্ধ করুন' : 'আমাদের সাথে যোগাযোগ করুন'}
            title={open ? 'বন্ধ করুন' : 'যোগাযোগ করুন'}
            onClick={() => setOpen((prev) => !prev)}
          >
            <AnimatePresence mode="wait" initial={false}>
              {open ? (
                <motion.span
                  key="close"
                  className="floating-social-toggle-glyph"
                  initial={{ opacity: 0, rotate: -70, scale: 0.7 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 70, scale: 0.7 }}
                  transition={{ duration: 0.16, ease: EASE_EDITORIAL }}
                >
                  <X size={20} aria-hidden="true" />
                </motion.span>
              ) : (
                <motion.span
                  key="open"
                  className="floating-social-toggle-glyph"
                  initial={{ opacity: 0, rotate: 70, scale: 0.7 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: -70, scale: 0.7 }}
                  transition={{ duration: 0.16, ease: EASE_EDITORIAL }}
                >
                  <MessageCircle size={20} aria-hidden="true" />
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </div>
        <button
          type="button"
          className="floating-social-caption"
          aria-expanded={open}
          aria-controls="floating-social-menu"
          onClick={() => setOpen((prev) => !prev)}
        >
          যেকোনো প্রয়োজনে
        </button>
      </div>
    </div>
  );
}
