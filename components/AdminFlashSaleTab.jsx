'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Save, Zap } from 'lucide-react';
import { motion } from 'motion/react';
import { FlashSaleBanner } from './FlashSaleBanner';
import { EASE_EDITORIAL } from './MotionPrimitives';
import { buildAdminHeaders } from '@/lib/adminClient';

function toLocalDateTimeInput(isoString) {
  const raw = String(isoString || '').trim();
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '';
  const offsetMs = d.getTimezoneOffset() * 60 * 1000;
  return new Date(d.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function AdminFlashSaleTab({
  token,
  initialSettings,
  showToast,
  onUnauthorized,
  onSaved,
}) {
  const [enabled, setEnabled] = useState(initialSettings?.flash_sale_enabled !== false);
  const [badge, setBadge] = useState(initialSettings?.flash_sale_badge || 'ফ্ল্যাশ সেল');
  const [title, setTitle] = useState(
    initialSettings?.flash_sale_title || 'কোরিয়ান বিউটি কালেকশনে বিশেষ ছাড়!'
  );
  const [subtitle, setSubtitle] = useState(
    initialSettings?.flash_sale_subtitle ||
      'সীমিত সময়ের অফার শেষ হওয়ার আগেই পছন্দের পণ্য অর্ডার করুন।'
  );
  const [ctaLabel, setCtaLabel] = useState(initialSettings?.flash_sale_cta_label || 'অফার দেখুন');
  const [ctaUrl, setCtaUrl] = useState(initialSettings?.flash_sale_cta_url || '#catalog');
  const [endsAtInput, setEndsAtInput] = useState(() =>
    toLocalDateTimeInput(initialSettings?.flash_sale_ends_at)
  );
  const [saving, setSaving] = useState(false);

  const showToastRef = useRef(showToast);
  const onUnauthorizedRef = useRef(onUnauthorized);
  useEffect(() => {
    showToastRef.current = showToast;
    onUnauthorizedRef.current = onUnauthorized;
  });

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/flash-sale', {
      headers: buildAdminHeaders(token),
      credentials: 'same-origin',
      cache: 'no-store',
    })
      .then((res) => res.json().then((data) => ({ res, data })))
      .then(({ res, data }) => {
        if (cancelled) return;
        if (res.status === 401) {
          if (onUnauthorizedRef.current) onUnauthorizedRef.current(data?.error);
          return;
        }
        if (res.ok && data?.flash_sale) {
          const fs = data.flash_sale;
          setEnabled(fs.flash_sale_enabled !== false);
          setBadge(fs.flash_sale_badge || 'ফ্ল্যাশ সেল');
          setTitle(fs.flash_sale_title || '');
          setSubtitle(fs.flash_sale_subtitle || '');
          setCtaLabel(fs.flash_sale_cta_label || '');
          setCtaUrl(fs.flash_sale_cta_url || '');
          setEndsAtInput(toLocalDateTimeInput(fs.flash_sale_ends_at));
        }
      })
      .catch(() => {
        // Keep initial form values on transient error
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const previewIso = useMemo(() => {
    if (!endsAtInput) return '';
    const d = new Date(endsAtInput);
    return Number.isNaN(d.getTime()) ? '' : d.toISOString();
  }, [endsAtInput]);

  const previewSettings = useMemo(
    () => ({
      flash_sale_enabled: enabled,
      flash_sale_badge: badge,
      flash_sale_title: title || 'কোরিয়ান বিউটি কালেকশনে বিশেষ ছাড়!',
      flash_sale_subtitle: subtitle,
      flash_sale_cta_label: ctaLabel,
      flash_sale_cta_url: ctaUrl,
      flash_sale_ends_at: previewIso,
    }),
    [enabled, badge, title, subtitle, ctaLabel, ctaUrl, previewIso]
  );

  function setQuickDuration(hours) {
    const target = new Date(Date.now() + hours * 60 * 60 * 1000);
    setEndsAtInput(toLocalDateTimeInput(target.toISOString()));
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const endsIso = endsAtInput ? new Date(endsAtInput).toISOString() : '';
      const res = await fetch('/api/admin/flash-sale', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: buildAdminHeaders(token, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          flash_sale_enabled: enabled,
          flash_sale_badge: badge,
          flash_sale_title: title,
          flash_sale_subtitle: subtitle,
          flash_sale_cta_label: ctaLabel,
          flash_sale_cta_url: ctaUrl,
          flash_sale_ends_at: endsIso,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        if (onUnauthorized) onUnauthorized(data?.error);
        return;
      }
      if (!res.ok) {
        showToast('error', data?.error || 'ফ্ল্যাশ সেল তথ্য সংরক্ষণ করা যায়নি।');
        return;
      }
      if (onSaved && data?.settings) {
        onSaved(data.settings);
      }
      showToast('ok', 'ফ্ল্যাশ সেল ব্যানার সফলভাবে হালনাগাদ হয়েছে।');
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    } finally {
      setSaving(false);
    }
  }

  return (
    <motion.div
      style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '920px' }}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE_EDITORIAL }}
    >
      <section className="data-section">
        <div className="data-section-header">
          <div>
            <h2 className="data-section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <Zap size={17} aria-hidden="true" />
              <span>ফ্ল্যাশ সেল কাউন্টডাউন ব্যানার</span>
            </h2>
            <p className="section-meta" style={{ fontSize: '13px', marginTop: '2px' }}>
              হোমপেজের হিরো সেকশনে সীমিত সময়ের ছাড় ও লাইভ কাউন্টডাউন এখান থেকে নিয়ন্ত্রণ করুন। ক্রেতারা ক্রস বাটনে ক্লিক করে ব্যানারটি বন্ধ করতে পারবেন।
            </p>
          </div>
        </div>

        <div style={{ padding: '18px 20px 0 20px' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--ink-muted)', marginBottom: '8px' }}>
            লাইভ প্রিভিউ {enabled ? '(চালু)' : '(বন্ধ রাখা হয়েছে)'}
          </div>
          <div style={{ opacity: enabled ? 1 : 0.45, borderRadius: 'var(--radius-sm)', overflow: 'hidden' }}>
            <FlashSaleBanner settings={previewSettings} previewMode />
          </div>
        </div>

        <form onSubmit={handleSave} className="form-grid" style={{ padding: '20px' }}>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              cursor: 'pointer',
              fontSize: '14.5px',
              fontWeight: 700,
              width: 'fit-content',
            }}
          >
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            <span>হোমপেজে ফ্ল্যাশ সেল ব্যানার চালু রাখুন</span>
          </label>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="fs_badge" className="field-label">
                ব্যাজ লেখা
              </label>
              <input
                id="fs_badge"
                type="text"
                className="field-input"
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
                placeholder="যেমন: ফ্ল্যাশ সেল"
                maxLength={40}
              />
            </div>

            <div className="field-group">
              <label htmlFor="fs_ends_at" className="field-label">
                শেষ হওয়ার তারিখ ও সময়
              </label>
              <input
                id="fs_ends_at"
                type="datetime-local"
                className="field-input tabular"
                value={endsAtInput}
                onChange={(e) => setEndsAtInput(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', color: 'var(--ink-muted)', fontWeight: 600 }}>দ্রুত সময় সেট করুন:</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setQuickDuration(6)}>
              ৬ ঘণ্টা
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setQuickDuration(24)}>
              ২৪ ঘণ্টা
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setQuickDuration(48)}>
              ৪৮ ঘণ্টা
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setQuickDuration(72)}>
              ৩ দিন
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEndsAtInput('')}>
              টাইমার সরান
            </button>
          </div>

          <div className="field-group">
            <label htmlFor="fs_title" className="field-label">
              মূল শিরোনাম *
            </label>
            <input
              id="fs_title"
              type="text"
              className="field-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="যেমন: কোরিয়ান বিউটি কালেকশনে বিশেষ ছাড়!"
              maxLength={140}
              required={enabled}
            />
          </div>

          <div className="field-group">
            <label htmlFor="fs_subtitle" className="field-label">
              সংক্ষিপ্ত বিবরণ <span className="field-optional">(ঐচ্ছিক)</span>
            </label>
            <input
              id="fs_subtitle"
              type="text"
              className="field-input"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="যেমন: সীমিত সময়ের অফার শেষ হওয়ার আগেই অর্ডার করুন।"
              maxLength={220}
            />
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="fs_cta_label" className="field-label">
                বাটনের লেখা <span className="field-optional">(ঐচ্ছিক)</span>
              </label>
              <input
                id="fs_cta_label"
                type="text"
                className="field-input"
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="যেমন: অফার দেখুন"
                maxLength={40}
              />
            </div>

            <div className="field-group">
              <label htmlFor="fs_cta_url" className="field-label">
                বাটনের লিংক <span className="field-optional">(ঐচ্ছিক)</span>
              </label>
              <input
                id="fs_cta_url"
                type="text"
                className="field-input"
                value={ctaUrl}
                onChange={(e) => setCtaUrl(e.target.value)}
                placeholder="#catalog বা /categories/..."
                maxLength={300}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={saving} style={{ alignSelf: 'flex-start' }}>
            <Save size={15} aria-hidden="true" />
            <span>{saving ? 'সংরক্ষণ হচ্ছে...' : 'ফ্ল্যাশ সেল সংরক্ষণ করুন'}</span>
          </button>
        </form>
      </section>
    </motion.div>
  );
}
