'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BadgePercent, ExternalLink, Eye, PencilLine, Save } from 'lucide-react';
import { motion } from 'motion/react';
import { OffersGuideView } from './OffersGuideView';
import { EASE_EDITORIAL } from './MotionPrimitives';
import { buildAdminHeaders } from '@/lib/adminClient';
import { formatReferralPercent } from '@/lib/commerce';

export function AdminOffersGuideTab({
  token,
  initialSettings,
  showToast,
  onUnauthorized,
  onSaved,
}) {
  const [form, setForm] = useState(() => ({
    offers_guide_title: initialSettings?.offers_guide_title || 'রেফার ও কুপন সিস্টেম গাইড',
    offers_guide_subtitle: initialSettings?.offers_guide_subtitle || '',
    offers_guide_referral_title:
      initialSettings?.offers_guide_referral_title || 'রেফারেল কমিশন সিস্টেম',
    offers_guide_referral_body: initialSettings?.offers_guide_referral_body || '',
    offers_guide_coupon_title:
      initialSettings?.offers_guide_coupon_title || 'কুপন ডিসকাউন্ট সিস্টেম',
    offers_guide_coupon_body: initialSettings?.offers_guide_coupon_body || '',
    offers_guide_note: initialSettings?.offers_guide_note || '',
  }));
  const [mode, setMode] = useState('edit');
  const [saving, setSaving] = useState(false);

  const liveRateText = formatReferralPercent(
    initialSettings?.referral_order_amount ?? 100,
    initialSettings?.referral_commission ?? 20
  );

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/offers-guide', {
      headers: buildAdminHeaders(token),
      credentials: 'same-origin',
      cache: 'no-store',
    })
      .then((res) => res.json().then((data) => ({ res, data })))
      .then(({ res, data }) => {
        if (cancelled) return;
        if (res.ok && data?.settings) {
          const s = data.settings;
          setForm({
            offers_guide_title: s.offers_guide_title || '',
            offers_guide_subtitle: s.offers_guide_subtitle || '',
            offers_guide_referral_title: s.offers_guide_referral_title || '',
            offers_guide_referral_body: s.offers_guide_referral_body || '',
            offers_guide_coupon_title: s.offers_guide_coupon_title || '',
            offers_guide_coupon_body: s.offers_guide_coupon_body || '',
            offers_guide_note: s.offers_guide_note || '',
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token]);

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/offers-guide', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: buildAdminHeaders(token, { 'Content-Type': 'application/json' }),
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        if (onUnauthorized) onUnauthorized(data?.error);
        return;
      }
      if (!res.ok) {
        showToast('error', data?.error || 'রেফার ও কুপন গাইড সংরক্ষণ করা যায়নি।');
        return;
      }
      if (onSaved && data.settings) onSaved(data.settings);
      showToast('ok', 'রেফার ও কুপন গাইড সফলভাবে সংরক্ষণ হয়েছে।');
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    } finally {
      setSaving(false);
    }
  }

  return (
    <motion.section
      className="data-section"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE_EDITORIAL }}
    >
      <div className="data-section-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 className="data-section-title">রেফার ও কুপন গাইড পেজ সম্পাদনা</h2>
          <p className="section-meta" style={{ fontSize: '13px', marginTop: '2px' }}>
            শিরোনামের জন্য <code>## শিরোনাম</code>, তালিকার জন্য <code>- পয়েন্ট</code> এবং স্বয়ংক্রিয় রেফারেল শতাংশ দেখাতে{' '}
            <code>{'{rate}'}</code> ব্যবহার করুন।
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span
            className="offers-guide-admin-rate tabular"
            title="সেটিংস থেকে স্বয়ংক্রিয়ভাবে হিসাব করা বর্তমান রেফারেল হার"
          >
            <BadgePercent size={14} aria-hidden="true" />
            <span>বর্তমান হার: {liveRateText}</span>
          </span>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'edit' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setMode('edit')}
          >
            <PencilLine size={14} aria-hidden="true" />
            <span>এডিটর</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'preview' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setMode('preview')}
          >
            <Eye size={14} aria-hidden="true" />
            <span>প্রিভিউ</span>
          </button>
          <Link
            href="/offers-guide"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-sm btn-outline"
          >
            <ExternalLink size={14} aria-hidden="true" />
            <span>পেজ দেখুন</span>
          </Link>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}
      >
        {mode === 'edit' ? (
          <>
            <div className="form-row-2">
              <div className="field-group">
                <label htmlFor="og_title" className="field-label">
                  পেজের শিরোনাম *
                </label>
                <input
                  id="og_title"
                  type="text"
                  className="field-input"
                  value={form.offers_guide_title}
                  onChange={(e) => updateField('offers_guide_title', e.target.value)}
                  required
                />
              </div>
              <div className="field-group">
                <label htmlFor="og_subtitle" className="field-label">
                  উপশিরোনাম (সংক্ষিপ্ত পরিচিতি)
                </label>
                <input
                  id="og_subtitle"
                  type="text"
                  className="field-input"
                  value={form.offers_guide_subtitle}
                  onChange={(e) => updateField('offers_guide_subtitle', e.target.value)}
                />
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="og_ref_title" className="field-label">
                রেফারেল অংশের শিরোনাম *
              </label>
              <input
                id="og_ref_title"
                type="text"
                className="field-input"
                value={form.offers_guide_referral_title}
                onChange={(e) => updateField('offers_guide_referral_title', e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label htmlFor="og_ref_body" className="field-label">
                রেফারেল অংশের বিবরণ * <span className="field-optional">({'{rate}'} = {liveRateText})</span>
              </label>
              <textarea
                id="og_ref_body"
                className="field-textarea policy-editor-textarea"
                rows={8}
                value={form.offers_guide_referral_body}
                onChange={(e) => updateField('offers_guide_referral_body', e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label htmlFor="og_coupon_title" className="field-label">
                কুপন অংশের শিরোনাম *
              </label>
              <input
                id="og_coupon_title"
                type="text"
                className="field-input"
                value={form.offers_guide_coupon_title}
                onChange={(e) => updateField('offers_guide_coupon_title', e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label htmlFor="og_coupon_body" className="field-label">
                কুপন অংশের বিবরণ *
              </label>
              <textarea
                id="og_coupon_body"
                className="field-textarea policy-editor-textarea"
                rows={8}
                value={form.offers_guide_coupon_body}
                onChange={(e) => updateField('offers_guide_coupon_body', e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label htmlFor="og_note" className="field-label">
                নিচের বিশেষ নোট
              </label>
              <input
                id="og_note"
                type="text"
                className="field-input"
                value={form.offers_guide_note}
                onChange={(e) => updateField('offers_guide_note', e.target.value)}
              />
            </div>
          </>
        ) : (
          <div className="policy-preview-box">
            <OffersGuideView
              settings={{ ...initialSettings, ...form }}
              isPreview
            />
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Save size={15} aria-hidden="true" />
            <span>{saving ? 'সংরক্ষণ হচ্ছে...' : 'গাইড পেজ সংরক্ষণ করুন'}</span>
          </button>
        </div>
      </form>
    </motion.section>
  );
}
