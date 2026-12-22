'use client';

import { useMemo, useState } from 'react';
import {
  Camera,
  Facebook,
  Globe,
  Instagram,
  Mail,
  MessageCircle,
  MessageSquare,
  Music2,
  Phone,
  PhoneCall,
  Send,
  Youtube,
} from 'lucide-react';
import { isSafeImageUrl } from '@/lib/commerce';

export function SocialIcon({ platform, iconUrl = '', size = 18 }) {
  const [failedUrl, setFailedUrl] = useState('');
  const safeIconUrl = useMemo(() => {
    const trimmed = String(iconUrl || '').trim();
    return trimmed && isSafeImageUrl(trimmed) ? trimmed : '';
  }, [iconUrl]);

  if (safeIconUrl && failedUrl !== safeIconUrl) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={safeIconUrl}
        alt=""
        aria-hidden="true"
        className="social-custom-icon"
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(safeIconUrl)}
      />
    );
  }

  const key = String(platform || '').toLowerCase();
  switch (key) {
    case 'whatsapp':
      return <MessageCircle size={size} aria-hidden="true" />;
    case 'imo':
      return <PhoneCall size={size} aria-hidden="true" />;
    case 'facebook':
      return <Facebook size={size} aria-hidden="true" />;
    case 'messenger':
      return <MessageSquare size={size} aria-hidden="true" />;
    case 'instagram':
      return <Instagram size={size} aria-hidden="true" />;
    case 'youtube':
      return <Youtube size={size} aria-hidden="true" />;
    case 'tiktok':
      return <Music2 size={size} aria-hidden="true" />;
    case 'telegram':
      return <Send size={size} aria-hidden="true" />;
    case 'phone':
      return <Phone size={size} aria-hidden="true" />;
    case 'email':
      return <Mail size={size} aria-hidden="true" />;
    case 'camera':
      return <Camera size={size} aria-hidden="true" />;
    default:
      return <Globe size={size} aria-hidden="true" />;
  }
}
