'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Eye, PencilLine, Save } from 'lucide-react';
import { motion } from 'motion/react';
import { PrivacyPolicyContent } from './PrivacyPolicyContent';
import { EASE_EDITORIAL } from './MotionPrimitives';
import { buildAdminHeaders } from '@/lib/adminClient';

export function AdminPrivacyTab({
  token,
  initialContent = '',
  showToast,
  onUnauthorized,
  onSaved,
}) {
  const [content, setContent] = useState(initialContent || '');
  const [mode, setMode] = useState('edit');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/privacy-policy', {
      headers: buildAdminHeaders(token),
      credentials: 'same-origin',
      cache: 'no-store',
    })
      .then((res) => res.json().then((data) => ({ res, data })))
      .then(({ res, data }) => {
        if (cancelled) return;
        if (res.ok && typeof data?.privacy_policy === 'string') {
          setContent(data.privacy_policy);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleSave(e) {
    e.preventDefault();
    if (!content.trim()) {
      showToast('error', 'প্রাইভেসি ও পলিসি লেখা খালি রাখা যাবে না।');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/admin/privacy-policy', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: buildAdminHeaders(token, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ privacy_policy: content }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        if (onUnauthorized) onUnauthorized(data?.error);
        return;
      }
      if (!res.ok) {
        showToast('error', data?.error || 'প্রাইভেসি ও পলিসি সংরক্ষণ করা যায়নি।');
        return;
      }
      setContent(data.privacy_policy || content);
      if (onSaved && data.settings) onSaved(data.settings);
      showToast('ok', 'প্রাইভেসি ও পলিসি সফলভাবে সংরক্ষণ হয়েছে।');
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
          <h2 className="data-section-title">প্রাইভেসি ও পলিসি সম্পাদনা</h2>
          <p className="section-meta" style={{ fontSize: '13px', marginTop: '2px' }}>
            শিরোনামের জন্য <code>## শিরোনাম</code> এবং তালিকার জন্য <code>- পয়েন্ট</code> ব্যবহার করুন।
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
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
            href="/privacy-policy"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-sm btn-outline"
          >
            <ExternalLink size={14} aria-hidden="true" />
            <span>পেজ দেখুন</span>
          </Link>
        </div>
      </div>

      <form onSubmit={handleSave} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {mode === 'edit' ? (
          <div className="field-group">
            <label htmlFor="privacy_policy_textarea" className="field-label">
              প্রাইভেসি ও পলিসি কনটেন্ট
            </label>
            <textarea
              id="privacy_policy_textarea"
              className="field-textarea policy-editor-textarea"
              rows={16}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="## আমাদের গোপনীয়তা নীতিমালা..."
              required
            />
          </div>
        ) : (
          <div className="policy-preview-box">
            <PrivacyPolicyContent content={content} />
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Save size={15} aria-hidden="true" />
            <span>{saving ? 'সংরক্ষণ হচ্ছে...' : 'প্রাইভেসি পলিসি সংরক্ষণ করুন'}</span>
          </button>
        </div>
      </form>
    </motion.section>
  );
}
