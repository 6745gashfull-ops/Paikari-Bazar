'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Edit2, ExternalLink, Plus, Save, Trash2, X } from 'lucide-react';
import { motion } from 'motion/react';
import { SocialIcon } from './SocialIcon';
import { EASE_EDITORIAL } from './MotionPrimitives';
import {
  SOCIAL_PLATFORMS,
  SOCIAL_PLATFORM_MAP,
  isSafeImageUrl,
  toBanglaDigits,
} from '@/lib/commerce';
import { buildAdminHeaders } from '@/lib/adminClient';

export function AdminSocialLinksTab({ token, showToast, onUnauthorized }) {
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [platform, setPlatform] = useState('whatsapp');
  const [label, setLabel] = useState('হোয়াটসঅ্যাপ');
  const [url, setUrl] = useState('');
  const [iconUrl, setIconUrl] = useState('');
  const [sortOrder, setSortOrder] = useState('1');
  const [isActive, setIsActive] = useState(true);

  const showToastRef = useRef(showToast);
  const onUnauthorizedRef = useRef(onUnauthorized);
  useEffect(() => {
    showToastRef.current = showToast;
    onUnauthorizedRef.current = onUnauthorized;
  });

  const loadLinks = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/social-links', {
        headers: buildAdminHeaders(token),
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        if (onUnauthorizedRef.current) onUnauthorizedRef.current(data?.error);
        return;
      }
      if (!res.ok) {
        showToastRef.current('error', data?.error || 'সোশ্যাল লিংক লোড করা যায়নি।');
        return;
      }
      setLinks(Array.isArray(data.links) ? data.links : []);
    } catch {
      showToastRef.current('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/social-links', {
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
          showToastRef.current('error', data?.error || 'সোশ্যাল লিংক লোড করা যায়নি।');
          setLoading(false);
          return;
        }
        setLinks(Array.isArray(data.links) ? data.links : []);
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

  function resetForm() {
    setEditingId(null);
    setPlatform('whatsapp');
    setLabel('হোয়াটসঅ্যাপ');
    setUrl('');
    setIconUrl('');
    setSortOrder(String(links.length + 1));
    setIsActive(true);
  }

  function handlePlatformChange(nextPlatform) {
    setPlatform(nextPlatform);
    const meta = SOCIAL_PLATFORM_MAP[nextPlatform];
    if (meta && !editingId) {
      setLabel(meta.label);
    }
  }

  function startEdit(item) {
    setEditingId(item.id);
    setPlatform(item.platform || 'website');
    setLabel(item.label || '');
    setUrl(item.url || '');
    setIconUrl(item.icon_url || '');
    setSortOrder(String(item.sort_order ?? 0));
    setIsActive(item.is_active !== false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const endpoint = editingId
        ? `/api/admin/social-links/${editingId}`
        : '/api/admin/social-links';
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        credentials: 'same-origin',
        headers: buildAdminHeaders(token, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          platform,
          label,
          url,
          icon_url: iconUrl.trim(),
          sort_order: Number(sortOrder) || 0,
          is_active: isActive,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        if (onUnauthorized) onUnauthorized(data?.error);
        return;
      }
      if (!res.ok) {
        showToast('error', data?.error || 'সোশ্যাল লিংক সংরক্ষণ করা যায়নি।');
        return;
      }
      showToast(
        'ok',
        editingId ? 'সোশ্যাল লিংক আপডেট হয়েছে।' : 'নতুন সোশ্যাল লিংক সফলভাবে যোগ হয়েছে।'
      );
      await loadLinks();
      resetForm();
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(item) {
    try {
      const res = await fetch(`/api/admin/social-links/${item.id}`, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: buildAdminHeaders(token, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          platform: item.platform,
          label: item.label,
          url: item.url,
          icon_url: item.icon_url || '',
          sort_order: item.sort_order,
          is_active: !item.is_active,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        if (onUnauthorized) onUnauthorized(data?.error);
        return;
      }
      if (!res.ok) {
        showToast('error', data?.error || 'স্ট্যাটাস আপডেট করা যায়নি।');
        return;
      }
      showToast('ok', `"${item.label}" ${data.link.is_active ? 'সক্রিয়' : 'বন্ধ'} করা হয়েছে।`);
      await loadLinks();
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    }
  }

  async function handleDelete(item) {
    try {
      const res = await fetch(`/api/admin/social-links/${item.id}`, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: buildAdminHeaders(token),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        if (onUnauthorized) onUnauthorized(data?.error);
        return;
      }
      if (!res.ok) {
        showToast('error', data?.error || 'সোশ্যাল লিংক মুছে ফেলা যায়নি।');
        return;
      }
      showToast('ok', `"${item.label}" মুছে ফেলা হয়েছে।`);
      if (editingId === item.id) resetForm();
      await loadLinks();
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    }
  }

  const activePlatformMeta = SOCIAL_PLATFORM_MAP[platform] || SOCIAL_PLATFORMS[0];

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
              {editingId ? 'সোশ্যাল লিংক সম্পাদনা করুন' : 'নতুন সোশ্যাল লিংক যোগ করুন'}
            </h2>
            <p className="section-meta" style={{ fontSize: '13px', marginTop: '2px' }}>
              ফ্লোটিং আইকন ও মোবাইল পণ্য পেজের নিচের বারে এই লিংকগুলো দেখাবে।
            </p>
          </div>
          {editingId && (
            <button type="button" className="btn btn-outline btn-sm" onClick={resetForm}>
              <X size={14} aria-hidden="true" />
              <span>বাতিল</span>
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="form-grid" style={{ padding: '20px' }}>
          <div className="field-group">
            <label htmlFor="social_platform" className="field-label">
              প্ল্যাটফর্ম *
            </label>
            <select
              id="social_platform"
              className="field-select"
              value={platform}
              onChange={(e) => handlePlatformChange(e.target.value)}
            >
              {SOCIAL_PLATFORMS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="social_label" className="field-label">
              নাম / লেবেল *
            </label>
            <input
              id="social_label"
              type="text"
              className="field-input"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="যেমন: হোয়াটসঅ্যাপ সাপোর্ট"
              maxLength={80}
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="social_url" className="field-label">
              লিংক বা নম্বর *
            </label>
            <input
              id="social_url"
              type="text"
              className="field-input"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder={activePlatformMeta.placeholder}
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="social_icon_url" className="field-label">
              আইকন লিংক <span className="field-optional">(ঐচ্ছিক)</span>
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <input
                id="social_icon_url"
                type="text"
                className="field-input"
                value={iconUrl}
                onChange={(e) => setIconUrl(e.target.value)}
                placeholder="https://example.com/icon.png"
                maxLength={600}
                style={{ flex: 1, minWidth: 0 }}
              />
              <span
                className={`admin-social-badge ${
                  iconUrl.trim() && isSafeImageUrl(iconUrl.trim()) ? 'has-custom-icon' : ''
                }`}
                style={{
                  width: '38px',
                  height: '38px',
                  backgroundColor:
                    iconUrl.trim() && isSafeImageUrl(iconUrl.trim())
                      ? 'transparent'
                      : activePlatformMeta.color,
                }}
                title="আইকন প্রিভিউ"
                aria-hidden="true"
              >
                <SocialIcon platform={platform} iconUrl={iconUrl.trim()} size={18} />
              </span>
            </div>
            <span style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>
              ফাঁকা রাখলে প্ল্যাটফর্মের অটো আইকন দেখাবে।
            </span>
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="social_order" className="field-label">
                ক্রম (Order)
              </label>
              <input
                id="social_order"
                type="number"
                min="0"
                className="field-input tabular"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              />
            </div>

            <div className="field-group" style={{ justifyContent: 'flex-end' }}>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: 600,
                  height: '42px',
                }}
              >
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span>সক্রিয় রাখুন</span>
              </label>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={saving}>
            {editingId ? <Save size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
            <span>
              {saving
                ? 'সংরক্ষণ হচ্ছে...'
                : editingId
                  ? 'পরিবর্তন সংরক্ষণ করুন'
                  : 'সোশ্যাল লিংক যোগ করুন'}
            </span>
          </button>
        </form>
      </section>

      <section className="data-section">
        <div className="data-section-header">
          <h2 className="data-section-title tabular">
            সংযুক্ত সোশ্যাল লিংক ({toBanglaDigits(links.length)}টি)
          </h2>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>প্ল্যাটফর্ম</th>
                <th>লিংক</th>
                <th>ক্রম</th>
                <th>অবস্থা</th>
                <th className="is-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                    লোড হচ্ছে...
                  </td>
                </tr>
              ) : links.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                    এখনো কোনো সোশ্যাল লিংক যোগ করা হয়নি।
                  </td>
                </tr>
              ) : (
                links.map((item) => {
                  const meta = SOCIAL_PLATFORM_MAP[item.platform] || {
                    label: item.platform,
                    color: '#52087f',
                  };
                  return (
                    <tr key={item.id}>
                      <td>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                          <span
                            className={`admin-social-badge ${
                              item.icon_url && isSafeImageUrl(item.icon_url)
                                ? 'has-custom-icon'
                                : ''
                            }`}
                            style={{
                              backgroundColor:
                                item.icon_url && isSafeImageUrl(item.icon_url)
                                  ? 'transparent'
                                  : meta.color,
                            }}
                            aria-hidden="true"
                          >
                            <SocialIcon
                              platform={item.platform}
                              iconUrl={item.icon_url}
                              size={14}
                            />
                          </span>
                          <span>{item.label || meta.label}</span>
                        </div>
                      </td>
                      <td>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            maxWidth: '200px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            color: 'var(--accent-secondary)',
                            fontSize: '13px',
                          }}
                        >
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {item.url}
                          </span>
                          <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      </td>
                      <td className="tabular">{toBanglaDigits(item.sort_order ?? 0)}</td>
                      <td>
                        <button
                          type="button"
                          className={`status-text ${item.is_active ? 'status-confirmed' : 'status-cancelled'}`}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontWeight: 600 }}
                          onClick={() => handleToggle(item)}
                        >
                          {item.is_active ? 'সক্রিয়' : 'বন্ধ'}
                        </button>
                      </td>
                      <td className="is-right">
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            aria-label={`${item.label} সম্পাদনা করুন`}
                            onClick={() => startEdit(item)}
                          >
                            <Edit2 size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            aria-label={`${item.label} মুছুন`}
                            onClick={() => handleDelete(item)}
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
