'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  FolderOpen,
  GitBranch,
  HardDriveUpload,
  KeyRound,
  Save,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import { motion } from 'motion/react';
import { EASE_EDITORIAL } from './MotionPrimitives';
import { buildAdminHeaders } from '@/lib/adminClient';
import { toBanglaDigits } from '@/lib/commerce';

const FOLDER_RULES = [
  { label: 'পণ্যের ছবি (Products)', path: 'products images/...' },
  { label: 'ক্যাটাগরি ছবি (Categories)', path: 'category images/...' },
  { label: 'সাব-ক্যাটাগরি ছবি (Subcategories)', path: 'sub-category images/...' },
  { label: 'হেডার স্লাইডার ছবি (Hero Sliders)', path: 'header slider images/...' },
  { label: 'লোগো, ফ্যাভিকন ও সোশ্যাল ব্যানার', path: 'রিপোজিটরির মূল ফোল্ডার (রুট /)' },
  { label: 'সোশ্যাল আইকন (Custom Social Icon)', path: 'social icons/...' },
];

export function AdminGitHubImageConfigTab({
  token,
  initialConfig,
  onConfigUpdated,
  showToast,
  onUnauthorized,
}) {
  const [githubToken, setGithubToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [hasSavedToken, setHasSavedToken] = useState(Boolean(initialConfig?.has_token));
  const [tokenMasked, setTokenMasked] = useState(initialConfig?.token_masked || '');
  const [repo, setRepo] = useState(initialConfig?.github_image_repo || '');
  const [branch, setBranch] = useState(initialConfig?.github_image_branch || 'main');
  const [webpQuality, setWebpQuality] = useState(String(initialConfig?.webp_quality ?? 92));
  const [maxWidth, setMaxWidth] = useState(String(initialConfig?.max_image_width ?? 1600));

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setTestResult(null);

    try {
      const res = await fetch('/api/admin/github-image-config', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: buildAdminHeaders(token, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          github_image_token: githubToken.trim(),
          github_image_repo: repo.trim(),
          github_image_branch: branch.trim() || 'main',
          webp_quality: Number(webpQuality) || 92,
          max_image_width: Number(maxWidth) || 1600,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        if (onUnauthorized) onUnauthorized(data?.error);
        return;
      }
      if (!res.ok) {
        showToast('error', data?.error || 'GitHub ইমেজ কনফিগ সংরক্ষণ করা যায়নি।');
        return;
      }

      setHasSavedToken(Boolean(data.config?.has_token));
      setTokenMasked(data.config?.token_masked || '');
      setGithubToken('');
      setRepo(data.config?.github_image_repo || repo.trim());
      setBranch(data.config?.github_image_branch || branch.trim() || 'main');
      setWebpQuality(String(data.config?.webp_quality ?? 92));
      setMaxWidth(String(data.config?.max_image_width ?? 1600));
      if (onConfigUpdated && data.config) {
        onConfigUpdated(data.config);
      }
      showToast('ok', 'GitHub ইমেজ কনফিগ ডাটাবেসে সংরক্ষিত হয়েছে।');
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setSaving(false);
    }
  }

  async function handleTestConnection() {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/admin/github-image-config/test', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildAdminHeaders(token, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          github_image_token: githubToken.trim(),
          github_image_repo: repo.trim(),
          github_image_branch: branch.trim() || 'main',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        if (onUnauthorized) onUnauthorized(data?.error);
        return;
      }
      setTestResult(data);
      if (data?.ok && !data?.warning) {
        showToast('ok', 'GitHub রিপোজিটরি সংযোগ সফলভাবে যাচাই হয়েছে!');
      } else if (data?.ok && data?.warning) {
        showToast('error', data.warning);
      } else {
        showToast('error', data?.error || 'GitHub সংযোগ ব্যর্থ হয়েছে।');
      }
    } catch {
      setTestResult({ ok: false, error: 'নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।' });
    } finally {
      setTesting(false);
    }
  }

  return (
    <motion.div
      className="gh-config-grid"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE_EDITORIAL }}
    >
      <section className="data-section">
        <div className="data-section-header">
          <div>
            <h2 className="data-section-title">GitHub ইমেজ কনফিগ (ডাটাবেস স্টোরেজ)</h2>
            <p className="section-meta" style={{ fontSize: '13.5px', marginTop: '4px' }}>
              ওয়েবসাইটের সকল ছবি স্বয়ংক্রিয়ভাবে উচ্চ-মানের WebP ফরম্যাটে রূপান্তর হয়ে নিচের GitHub রিপোজিটরিতে সংরক্ষিত হবে এবং jsDelivr CDN (<code>@commit-sha</code>) লিংকে প্রদর্শিত হবে।
            </p>
          </div>
          <span
            className="gh-config-status-text"
            style={{
              color: hasSavedToken && repo ? 'var(--status-delivered)' : 'var(--status-pending)',
            }}
          >
            {hasSavedToken && repo ? 'সক্রিয় কনফিগ সংরক্ষিত' : 'কনফিগ অসম্পূর্ণ'}
          </span>
        </div>

        <form onSubmit={handleSave} className="form-grid" style={{ padding: '20px' }}>
          <div className="field-group">
            <label htmlFor="gh_image_token" className="field-label">
              GITHUB_IMAGE_TOKEN {hasSavedToken ? <span className="field-optional">(নতুন টোকেন দিলে আপডেট হবে)</span> : '*'}
            </label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <KeyRound
                size={15}
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: '12px',
                  color: 'var(--ink-muted)',
                  pointerEvents: 'none',
                }}
              />
              <input
                id="gh_image_token"
                type={showToken ? 'text' : 'password'}
                className="field-input"
                style={{ paddingLeft: '36px', paddingRight: '42px', width: '100%' }}
                value={githubToken}
                onChange={(e) => setGithubToken(e.target.value)}
                placeholder={
                  hasSavedToken
                    ? `সংরক্ষিত টোকেন: ${tokenMasked} (পরিবর্তন করতে নতুন টোকেন দিন)`
                    : 'github_pat_... অথবা ghp_...'
                }
                autoComplete="new-password"
                required={!hasSavedToken}
              />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{
                  position: 'absolute',
                  right: '4px',
                  minHeight: '32px',
                  padding: '0 8px',
                }}
                onClick={() => setShowToken((prev) => !prev)}
                aria-label={showToken ? 'টোকেন লুকান' : 'টোকেন দেখুন'}
              >
                {showToken ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
              </button>
            </div>
            <span style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>
              GitHub Fine-grained Personal Access Token দিন যেখানে ওই রিপোর ওপর <strong>Contents: Read and write</strong> অনুমতি আছে। এটি সম্পূর্ণ সার্ভারে ডাটাবেসের <code>github_images_config</code> টেবিলে নিরাপদ থাকবে।
            </span>
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="gh_image_repo" className="field-label">
                GITHUB_IMAGE_REPO *
              </label>
              <input
                id="gh_image_repo"
                type="text"
                className="field-input"
                value={repo}
                onChange={(e) => setRepo(e.target.value)}
                placeholder="যেমন: username/paikari-bazar-images"
                required
              />
              <span style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>
                অবশ্যই <strong>Public</strong> রিপোজিটরি হতে হবে যাতে jsDelivr CDN কাজ করে।
              </span>
            </div>

            <div className="field-group">
              <label htmlFor="gh_image_branch" className="field-label">
                GITHUB_IMAGE_BRANCH *
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <GitBranch
                  size={15}
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: '12px',
                    color: 'var(--ink-muted)',
                    pointerEvents: 'none',
                  }}
                />
                <input
                  id="gh_image_branch"
                  type="text"
                  className="field-input"
                  style={{ paddingLeft: '36px', width: '100%' }}
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="main"
                  required
                />
              </div>
              <span style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>
                সাধারণত <code>main</code> বা <code>master</code> হয়।
              </span>
            </div>
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="gh_webp_quality" className="field-label">
                WebP অপ্টিমাইজেশন কোয়ালিটি
              </label>
              <select
                id="gh_webp_quality"
                className="field-select"
                value={webpQuality}
                onChange={(e) => setWebpQuality(e.target.value)}
              >
                <option value="98">৯৮% (Near-Lossless · সর্বোচ্চ মান)</option>
                <option value="95">৯৫% (প্রায় নিখুঁত · মাঝারি সাইজ)</option>
                <option value="92">৯২% (সর্বোত্তম ভারসাম্য — প্রস্তাবিত)</option>
                <option value="88">৮৮% (হালকা সাইজ · দারুণ মান)</option>
              </select>
              <span style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>
                ডিফল্ট ৯২%-এ ছবির কোনো দৃশ্যমান মান না কমিয়ে ৪০%–৭৫% পর্যন্ত ফাইল সাইজ কমে।
              </span>
            </div>

            <div className="field-group">
              <label htmlFor="gh_max_width" className="field-label">
                সর্বোচ্চ ছবি প্রস্থ (Max Width)
              </label>
              <select
                id="gh_max_width"
                className="field-select"
                value={maxWidth}
                onChange={(e) => setMaxWidth(e.target.value)}
              >
                <option value="1200">১২০০ px (দ্রুত লোডিং)</option>
                <option value="1600">১৬০০ px (প্রস্তাবিত — HD স্পষ্টতা)</option>
                <option value="2000">২০০০ px (আল্ট্রা HD)</option>
                <option value="2400">২৪০০ px (অরিজিনাল বড় মাপ)</option>
              </select>
              <span style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>
                অতিরিক্ত বড় ছবি (যেমন ৪০০০px) এই মাপে অপ্টিমাইজ হবে; ছোট ছবি বড় করা হবে না।
              </span>
            </div>
          </div>

          {testResult && (
            <div
              className={`alert-box ${
                testResult.ok && !testResult.warning ? 'is-ok' : 'is-error'
              }`}
              role="status"
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                {testResult.ok && !testResult.warning ? (
                  <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
                ) : (
                  <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
                )}
                <div>
                  {testResult.ok ? (
                    <>
                      <strong>
                        সংযোগ সফল: <code>{testResult.repo}</code> ({testResult.branch})
                      </strong>
                      {testResult.warning ? (
                        <div style={{ marginTop: '4px' }}>{testResult.warning}</div>
                      ) : (
                        <div style={{ marginTop: '2px', fontSize: '12.5px' }}>
                          Public রিপোজিটরি এবং আপলোডের পূর্ণ অনুমতি যাচাই সম্পন্ন হয়েছে।
                        </div>
                      )}
                    </>
                  ) : (
                    <span>{testResult.error}</span>
                  )}
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={15} aria-hidden="true" />
              <span>{saving ? 'সংরক্ষণ হচ্ছে...' : 'কনফিগারেশন সংরক্ষণ করুন'}</span>
            </button>

            <button
              type="button"
              className="btn btn-outline"
              disabled={testing || (!repo.trim() && !hasSavedToken)}
              onClick={handleTestConnection}
            >
              <Wifi size={15} aria-hidden="true" />
              <span>{testing ? 'যাচাই হচ্ছে...' : 'সংযোগ পরীক্ষা করুন'}</span>
            </button>
          </div>
        </form>
      </section>

      <aside style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <section className="data-section" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <FolderOpen size={17} style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <h3 className="data-section-title" style={{ margin: 0, fontSize: '15.5px' }}>
              অটোমেটিক ফোল্ডার বিন্যাস
            </h3>
          </div>
          <div className="gh-folder-list">
            {FOLDER_RULES.map((item) => (
              <div key={item.label} className="gh-folder-row">
                <span className="gh-folder-label">{item.label}</span>
                <code className="gh-folder-path">{item.path}</code>
              </div>
            ))}
          </div>
        </section>

        <section className="data-section" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
            <ShieldCheck size={17} style={{ color: 'var(--accent-secondary)' }} aria-hidden="true" />
            <h3 className="data-section-title" style={{ margin: 0, fontSize: '15.5px' }}>
              GitHub সেটআপ নির্দেশিকা
            </h3>
          </div>
          <ol className="gh-guide-list">
            <li>
              GitHub-এ একটি নতুন <strong>Public</strong> রিপোজিটরি তৈরি করুন (যেমন{' '}
              <code>paikari-bazar-images</code>) এবং অন্তত একটি <code>README.md</code> যোগ করে{' '}
              <code>{branch || 'main'}</code> ব্রাঞ্চ চালু করুন।
            </li>
            <li>
              GitHub <em>Settings → Developer settings → Personal access tokens → Fine-grained tokens</em> থেকে ওই রিপোর ওপর <strong>Contents: Read and write</strong> পারমিশন দিয়ে টোকেন বানান।
            </li>
            <li>
              বাম পাশের ফর্মে টোকেন, রিপোর নাম ও ব্রাঞ্চ দিয়ে সেভ করুন এবং{' '}
              <strong>&ldquo;সংযোগ পরীক্ষা করুন&rdquo;</strong> ক্লিক করে যাচাই করুন।
            </li>
            <li>
              এখন পণ্য, ক্যাটাগরি, সাব-ক্যাটাগরি, স্লাইডার ও ব্র্যান্ডিংয়ে যেকোনো ছবি আপলোড করলেই তা অটোমেটিক{' '}
              <code>.webp</code> হয়ে jsDelivr <code>@commit-sha</code> লিংকে যুক্ত হবে, এবং কোনো আইটেম মুছে ফেললে বা ছবি পরিবর্তন করলে পুরোনো অব্যবহৃত ছবি GitHub রিপো থেকে স্বয়ংক্রিয়ভাবে মুছে যাবে।
            </li>
          </ol>
          <div
            style={{
              marginTop: '12px',
              paddingTop: '10px',
              borderTop: '1px solid var(--border-subtle)',
              fontSize: '12px',
              color: 'var(--ink-muted)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <HardDriveUpload size={14} aria-hidden="true" />
            <span>সর্বোচ্চ ফাইল সাইজ: {toBanglaDigits(15)} MB · অটো-WebP ও অটো-ক্লিনআপ সক্রিয়</span>
          </div>
        </section>
      </aside>
    </motion.div>
  );
}
