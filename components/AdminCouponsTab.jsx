'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Edit2, Plus, Trash2, Users, X } from 'lucide-react';
import { motion } from 'motion/react';
import { EASE_EDITORIAL } from './MotionPrimitives';
import { formatCurrency, parseAllowedPhones, toBanglaDigits } from '@/lib/commerce';
import { buildAdminHeaders } from '@/lib/adminClient';

function formatDateInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function AdminCouponsTab({
  token,
  currencySymbol = '৳',
  showToast,
  onUnauthorized,
}) {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState('percent');
  const [discountValue, setDiscountValue] = useState('10');
  const [minOrderAmount, setMinOrderAmount] = useState('500');
  const [maxUses, setMaxUses] = useState('');
  const [maxUsesPerPhone, setMaxUsesPerPhone] = useState('1');
  const [targetScope, setTargetScope] = useState('all');
  const [allowedPhonesText, setAllowedPhonesText] = useState('');
  const [expiresAt, setExpiresAt] = useState('');

  const showToastRef = useRef(showToast);
  const onUnauthorizedRef = useRef(onUnauthorized);
  useEffect(() => {
    showToastRef.current = showToast;
    onUnauthorizedRef.current = onUnauthorized;
  });

  const phonePreview = useMemo(() => {
    if (targetScope !== 'specific') return { ok: true, count: 0, error: '' };
    const parsed = parseAllowedPhones(allowedPhonesText);
    return {
      ok: parsed.ok,
      count: parsed.phones.length,
      error: parsed.ok ? '' : parsed.error,
    };
  }, [targetScope, allowedPhonesText]);

  const resetForm = useCallback(() => {
    setEditingId(null);
    setCode('');
    setDiscountType('percent');
    setDiscountValue('10');
    setMinOrderAmount('500');
    setMaxUses('');
    setMaxUsesPerPhone('1');
    setTargetScope('all');
    setAllowedPhonesText('');
    setExpiresAt('');
  }, []);

  const loadCoupons = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/coupons', {
        headers: buildAdminHeaders(token),
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.status === 401) {
        if (onUnauthorizedRef.current) onUnauthorizedRef.current(data?.error);
        return;
      }
      if (!res.ok) {
        showToastRef.current('error', data?.error || 'কুপন তালিকা লোড করা যায়নি।');
        return;
      }
      setCoupons(Array.isArray(data.coupons) ? data.coupons : []);
    } catch {
      showToastRef.current('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/coupons', {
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
        if (!res.ok) {
          showToastRef.current('error', data?.error || 'কুপন তালিকা লোড করা যায়নি।');
          setLoading(false);
          return;
        }
        setCoupons(Array.isArray(data.coupons) ? data.coupons : []);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        showToastRef.current('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  function startEdit(coupon) {
    setEditingId(coupon.id);
    setCode(coupon.code || '');
    setDiscountType(coupon.discount_type === 'fixed' ? 'fixed' : 'percent');
    setDiscountValue(String(coupon.discount_value ?? '10'));
    setMinOrderAmount(String(coupon.min_order_amount ?? '0'));
    setMaxUses(coupon.max_uses != null ? String(coupon.max_uses) : '');
    setMaxUsesPerPhone(
      coupon.max_uses_per_phone != null ? String(coupon.max_uses_per_phone) : ''
    );
    setTargetScope(coupon.target_scope === 'specific' ? 'specific' : 'all');
    setAllowedPhonesText(
      Array.isArray(coupon.allowed_phones) ? coupon.allowed_phones.join(', ') : ''
    );
    setExpiresAt(formatDateInput(coupon.expires_at));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (targetScope === 'specific') {
      const parsed = parseAllowedPhones(allowedPhonesText);
      if (!parsed.ok) {
        showToast('error', parsed.error);
        return;
      }
      if (parsed.phones.length === 0) {
        showToast('error', 'নির্দিষ্ট নম্বরের কুপনের জন্য কমপক্ষে ১টি মোবাইল নম্বর লিখুন।');
        return;
      }
    }

    setSaving(true);
    try {
      const isEditing = Boolean(editingId);
      const url = isEditing ? `/api/admin/coupons/${editingId}` : '/api/admin/coupons';
      const method = isEditing ? 'PUT' : 'POST';
      const existing = isEditing ? coupons.find((c) => c.id === editingId) : null;

      const res = await fetch(url, {
        method,
        credentials: 'same-origin',
        headers: buildAdminHeaders(token, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          code,
          discount_type: discountType,
          discount_value: Number(discountValue),
          min_order_amount: Number(minOrderAmount) || 0,
          max_uses: maxUses ? Number(maxUses) : null,
          max_uses_per_phone: maxUsesPerPhone ? Number(maxUsesPerPhone) : null,
          target_scope: targetScope,
          allowed_phones: targetScope === 'specific' ? allowedPhonesText : [],
          expires_at: expiresAt || null,
          is_active: existing ? existing.is_active !== false : true,
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        if (onUnauthorized) onUnauthorized(data?.error);
        return;
      }
      if (!res.ok) {
        showToast('error', data?.error || 'কুপন সংরক্ষণ করা যায়নি।');
        return;
      }
      resetForm();
      showToast(
        'ok',
        isEditing
          ? `কুপন "${data.coupon.code}" হালনাগাদ হয়েছে।`
          : `কুপন "${data.coupon.code}" সফলভাবে যোগ হয়েছে।`
      );
      await loadCoupons();
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(coupon) {
    try {
      const res = await fetch(`/api/admin/coupons/${coupon.id}`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: buildAdminHeaders(token, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ is_active: !coupon.is_active }),
      });
      const data = await res.json();
      if (res.status === 401) {
        if (onUnauthorized) onUnauthorized(data?.error);
        return;
      }
      if (!res.ok) {
        showToast('error', data?.error || 'কুপন আপডেট করা যায়নি।');
        return;
      }
      showToast('ok', `কুপন "${coupon.code}" ${data.coupon.is_active ? 'চালু' : 'বন্ধ'} করা হয়েছে।`);
      await loadCoupons();
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    }
  }

  async function handleDelete(coupon) {
    try {
      const res = await fetch(`/api/admin/coupons/${coupon.id}`, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: buildAdminHeaders(token),
      });
      const data = await res.json();
      if (res.status === 401) {
        if (onUnauthorized) onUnauthorized(data?.error);
        return;
      }
      if (!res.ok) {
        showToast('error', data?.error || 'কুপন মুছে ফেলা যায়নি।');
        return;
      }
      if (editingId === coupon.id) {
        resetForm();
      }
      showToast('ok', `কুপন "${coupon.code}" মুছে ফেলা হয়েছে।`);
      await loadCoupons();
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    }
  }

  return (
    <motion.div
      className="admin-social-grid"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE_EDITORIAL }}
    >
      <section className="data-section">
        <div className="data-section-header">
          <div>
            <h2 className="data-section-title">
              {editingId ? 'কুপন কোড সম্পাদনা করুন' : 'নতুন কুপন কোড তৈরি করুন'}
            </h2>
            <p className="section-meta" style={{ fontSize: '12.5px', marginTop: '2px' }}>
              সবার জন্য বা নির্দিষ্ট নম্বরের জন্য কুপন এবং ব্যবহারের সীমা ঠিক করুন।
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="form-grid" style={{ padding: '18px' }}>
          <div className="field-group">
            <label htmlFor="coupon_code" className="field-label">
              কুপন কোড *
            </label>
            <input
              id="coupon_code"
              type="text"
              className="field-input"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              required
              placeholder="যেমন: SAVE10 বা EID100"
              maxLength={50}
            />
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="coupon_type" className="field-label">
                ছাড়ের ধরন
              </label>
              <select
                id="coupon_type"
                className="field-select"
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value)}
              >
                <option value="percent">শতাংশ (%)</option>
                <option value="fixed">নির্দিষ্ট টাকা ({currencySymbol})</option>
              </select>
            </div>
            <div className="field-group">
              <label htmlFor="coupon_value" className="field-label">
                ছাড়ের পরিমাণ *
              </label>
              <input
                id="coupon_value"
                type="number"
                step="0.01"
                min="1"
                max={discountType === 'percent' ? '90' : undefined}
                className="field-input tabular"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="coupon_scope" className="field-label">
              কাদের জন্য প্রযোজ্য
            </label>
            <select
              id="coupon_scope"
              className="field-select"
              value={targetScope}
              onChange={(e) => setTargetScope(e.target.value)}
            >
              <option value="all">সবার জন্য (যেকোনো নম্বর)</option>
              <option value="specific">নির্দিষ্ট মোবাইল নম্বর(সমূহ)</option>
            </select>
          </div>

          {targetScope === 'specific' && (
            <div className="field-group">
              <label htmlFor="coupon_allowed_phones" className="field-label">
                অনুমোদিত মোবাইল নম্বর(সমূহ) *
              </label>
              <textarea
                id="coupon_allowed_phones"
                className="field-textarea tabular"
                style={{ minHeight: '78px' }}
                value={allowedPhonesText}
                onChange={(e) => setAllowedPhonesText(e.target.value)}
                placeholder={'01711223344, 01811223344\n(কমা, স্পেস বা নতুন লাইনে লিখুন)'}
                required
              />
              {phonePreview.error ? (
                <span className="field-error">{phonePreview.error}</span>
              ) : (
                <span style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>
                  মোট বৈধ নম্বর: {toBanglaDigits(phonePreview.count)}টি
                </span>
              )}
            </div>
          )}

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="coupon_min_order" className="field-label">
                ন্যূনতম অর্ডার ({currencySymbol})
              </label>
              <input
                id="coupon_min_order"
                type="number"
                step="1"
                min="0"
                className="field-input tabular"
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label htmlFor="coupon_max_uses" className="field-label">
                মোট ব্যবহার সীমা <span className="field-optional">(ঐচ্ছিক)</span>
              </label>
              <input
                id="coupon_max_uses"
                type="number"
                step="1"
                min="1"
                className="field-input tabular"
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
                placeholder="ফাঁকা = সীমাহীন"
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="coupon_per_phone" className="field-label">
                প্রতি নম্বরে সীমা <span className="field-optional">(ঐচ্ছিক)</span>
              </label>
              <input
                id="coupon_per_phone"
                type="number"
                step="1"
                min="1"
                className="field-input tabular"
                value={maxUsesPerPhone}
                onChange={(e) => setMaxUsesPerPhone(e.target.value)}
                placeholder="যেমন: 1"
              />
            </div>
            <div className="field-group">
              <label htmlFor="coupon_expires" className="field-label">
                মেয়াদ শেষ <span className="field-optional">(ঐচ্ছিক)</span>
              </label>
              <input
                id="coupon_expires"
                type="date"
                className="field-input"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </div>
          </div>

          <p style={{ fontSize: '12px', color: 'var(--ink-muted)', margin: 0 }}>
            শুধুমাত্র অর্ডার সম্পন্ন হলেই কুপন ব্যবহারের হিসাব বাড়বে — কেবল প্রয়োগ করলে নয়।
          </p>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary" disabled={saving} style={{ flex: 1 }}>
              {editingId ? <Edit2 size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
              <span>
                {saving
                  ? 'সংরক্ষণ হচ্ছে...'
                  : editingId
                    ? 'কুপন হালনাগাদ করুন'
                    : 'কুপন যোগ করুন'}
              </span>
            </button>
            {editingId && (
              <button type="button" className="btn btn-outline" onClick={resetForm}>
                <X size={15} aria-hidden="true" />
                <span>বাতিল</span>
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="data-section">
        <div className="data-section-header">
          <h2 className="data-section-title tabular">
            বর্তমান কুপনসমূহ ({toBanglaDigits(coupons.length)}টি)
          </h2>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>কোড</th>
                <th>ছাড়</th>
                <th>কাদের জন্য</th>
                <th>ব্যবহার / সীমা</th>
                <th>অবস্থা</th>
                <th className="is-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                    লোড হচ্ছে...
                  </td>
                </tr>
              ) : coupons.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                    এখনো কোনো কুপন তৈরি করা হয়নি।
                  </td>
                </tr>
              ) : (
                coupons.map((c) => {
                  const isSpecific = c.target_scope === 'specific';
                  const phones = Array.isArray(c.allowed_phones) ? c.allowed_phones : [];
                  return (
                    <tr key={c.id}>
                      <td>
                        <div style={{ fontWeight: 700, letterSpacing: '0.03em' }}>{c.code}</div>
                        <div style={{ fontSize: '11.5px', color: 'var(--ink-muted)' }} className="tabular">
                          ন্যূনতম: {formatCurrency(c.min_order_amount, currencySymbol)}
                        </div>
                      </td>
                      <td className="tabular" style={{ fontWeight: 600 }}>
                        {c.discount_type === 'fixed'
                          ? formatCurrency(c.discount_value, currencySymbol)
                          : `${toBanglaDigits(c.discount_value)}%`}
                      </td>
                      <td>
                        {isSpecific ? (
                          <div
                            title={phones.join(', ')}
                            style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}
                          >
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontSize: '12.5px',
                                fontWeight: 600,
                                color: 'var(--accent)',
                              }}
                            >
                              <Users size={13} aria-hidden="true" />
                              <span>{toBanglaDigits(phones.length)}টি নম্বর</span>
                            </span>
                            {phones[0] && (
                              <span
                                className="tabular"
                                style={{ fontSize: '11.5px', color: 'var(--ink-muted)' }}
                              >
                                {phones[0]}
                                {phones.length > 1 ? ` +${toBanglaDigits(phones.length - 1)}` : ''}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span style={{ fontSize: '12.5px', fontWeight: 600 }}>সবার জন্য</span>
                        )}
                      </td>
                      <td className="tabular">
                        <div style={{ fontWeight: 600 }}>
                          {toBanglaDigits(c.used_count)}
                          {c.max_uses != null ? ` / ${toBanglaDigits(c.max_uses)}` : ' / ∞'}
                        </div>
                        <div style={{ fontSize: '11.5px', color: 'var(--ink-muted)' }}>
                          প্রতি নম্বর:{' '}
                          {c.max_uses_per_phone != null
                            ? `${toBanglaDigits(c.max_uses_per_phone)} বার`
                            : 'সীমাহীন'}
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`status-text ${c.is_active ? 'status-confirmed' : 'status-cancelled'}`}
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            padding: 0,
                            fontWeight: 600,
                          }}
                          onClick={() => handleToggle(c)}
                        >
                          {c.is_active ? 'সক্রিয়' : 'বন্ধ'}
                        </button>
                      </td>
                      <td className="is-right">
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            aria-label={`${c.code} কুপন সম্পাদনা করুন`}
                            onClick={() => startEdit(c)}
                          >
                            <Edit2 size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            aria-label={`${c.code} কুপন মুছুন`}
                            onClick={() => handleDelete(c)}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </motion.div>
  );
}
