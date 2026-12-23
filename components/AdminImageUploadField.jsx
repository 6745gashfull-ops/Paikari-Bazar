'use client';

import { useId, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { buildAdminHeaders } from '@/lib/adminClient';
import { ShimmerImage } from './ShimmerImage';
import { optimizeImageFileClientSide } from '@/lib/clientImageOptimizer';
import { isSafeImageUrl, toBanglaDigits } from '@/lib/commerce';
import { resolveGitHubImageTarget } from '@/lib/githubImageCore';

function formatBytesBangla(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${toBanglaDigits(num)} B`;
  if (num < 1024 * 1024) return `${toBanglaDigits(Math.round(num / 102.4) / 10)} KB`;
  return `${toBanglaDigits(Math.round((num / (1024 * 1024)) * 100) / 100)} MB`;
}

export function AdminImageUploadField({
  id,
  label,
  required = false,
  optionalText = '(ঐচ্ছিক)',
  helperText = '',
  value = '',
  onChange,
  target = 'product',
  hint = '',
  token = '',
  previewVariant = 'square',
  allowClear = true,
  onUnauthorized,
  onOpenGitHubConfig,
}) {
  const fallbackId = useId();
  const inputId = id || fallbackId;
  const fileInputRef = useRef(null);
  const draftUrlsRef = useRef(new Set());

  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [needsConfig, setNeedsConfig] = useState(false);
  const [uploadStats, setUploadStats] = useState(null);

  const trimmedUrl = String(value || '').trim();
  const hasPreview = Boolean(trimmedUrl) && isSafeImageUrl(trimmedUrl);
  const targetMeta = resolveGitHubImageTarget(target);
  const folderHint = targetMeta?.folder ? `${targetMeta.folder}/` : 'রিপোর মূল ফোল্ডার (রুট)';

  async function discardUnusedDraftUrl(urlToDelete) {
    const clean = String(urlToDelete || '').trim();
    if (!clean || !draftUrlsRef.current.has(clean)) return;
    draftUrlsRef.current.delete(clean);
    try {
      await fetch('/api/admin/delete-image', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildAdminHeaders(token, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ url: clean }),
      });
    } catch {
      // Non-blocking background cleanup for replaced unsaved drafts
    }
  }

  async function processFile(file) {
    if (!file) return;
    setUploadError('');
    setNeedsConfig(false);

    if (file.type && !file.type.toLowerCase().startsWith('image/')) {
      setUploadError('শুধুমাত্র ছবির ফাইল (JPG, PNG, WebP, SVG ইত্যাদি) আপলোড করা যাবে।');
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setUploadError('ছবির ফাইল ১৫ মেগাবাইটের কম হতে হবে।');
      return;
    }

    const previousUrl = String(value || '').trim();
    setUploading(true);
    try {
      const optimized = await optimizeImageFileClientSide(file, target);

      const formData = new FormData();
      formData.append('file', optimized.file);
      formData.append('originalSize', String(optimized.originalSize));
      formData.append('target', target);
      if (hint) {
        formData.append('hint', String(hint));
      }

      const headers = buildAdminHeaders(token);
      const res = await fetch('/api/admin/upload-image', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setUploading(false);
        if (onUnauthorized) onUnauthorized(data?.error);
        return;
      }

      if (!res.ok || !data?.url) {
        setUploadError(data?.error || 'ছবি আপলোড করা যায়নি।');
        setNeedsConfig(Boolean(data?.needsConfig));
        setUploading(false);
        return;
      }

      draftUrlsRef.current.add(data.url);
      if (previousUrl && previousUrl !== data.url && draftUrlsRef.current.has(previousUrl)) {
        void discardUnusedDraftUrl(previousUrl);
      }

      const finalOriginalSize = Math.max(optimized.originalSize || 0, Number(data.originalSize) || 0);
      const finalOptimizedSize = Number(data.optimizedSize) || optimized.optimizedSize || 0;
      const savedPercent =
        finalOriginalSize > finalOptimizedSize && finalOriginalSize > 0
          ? Math.round(((finalOriginalSize - finalOptimizedSize) / finalOriginalSize) * 100)
          : Number(data.savedPercent) || 0;

      setUploadStats({
        width: data.width || optimized.width,
        height: data.height || optimized.height,
        originalSize: finalOriginalSize,
        optimizedSize: finalOptimizedSize,
        savedPercent,
        path: data.path,
        clientOptimized: optimized.clientOptimized,
      });
      onChange(data.url);
    } catch {
      setUploadError('নেটওয়ার্ক সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  function handleFileInputChange(e) {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (uploading) return;
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      processFile(file);
    }
  }

  return (
    <div className="field-group">
      <div className="img-upload-label-row">
        <label htmlFor={inputId} className="field-label" style={{ margin: 0 }}>
          {label} {required ? '*' : optionalText ? <span className="field-optional">{optionalText}</span> : null}
        </label>
        <span className="img-upload-folder-hint">ফোল্ডার: {folderHint}</span>
      </div>

      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={handleFileInputChange}
        disabled={uploading}
      />

      {!hasPreview ? (
        <div
          className={`img-upload-dropzone ${dragActive ? 'is-drag' : ''} ${uploading ? 'is-busy' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            if (!uploading) setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
        >
          <button
            type="button"
            className="img-upload-trigger-btn"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <span className="img-upload-icon-plate" aria-hidden="true">
              {uploading ? (
                <Loader2 size={20} className="img-upload-spin" />
              ) : (
                <ImagePlus size={20} />
              )}
            </span>
            <span className="img-upload-trigger-copy">
              <strong>
                {uploading
                  ? 'কোয়ালিটি অক্ষুণ্ণ রেখে WebP রূপান্তর ও আপলোড হচ্ছে...'
                  : 'ছবি নির্বাচন করুন অথবা এখানে টেনে ছাড়ুন'}
              </strong>
              <span>
                যেকোনো ফরম্যাট (JPG, PNG, WebP, SVG) উচ্চ-মানের মাল্টি-স্টেপ WebP হয়ে আপলোড হবে
              </span>
            </span>
            <span className="btn btn-primary btn-sm img-upload-action-pill">
              <Upload size={14} aria-hidden="true" />
              <span>{uploading ? 'অপেক্ষা করুন' : 'ছবি আপলোড'}</span>
            </span>
          </button>
        </div>
      ) : (
        <div
          className={`img-upload-preview-card is-${previewVariant} ${dragActive ? 'is-drag' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            if (!uploading) setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
        >
          <div className={`img-upload-thumb is-${previewVariant}`}>
            <ShimmerImage
              variant="overlay"
              src={trimmedUrl}
              alt={`${label} প্রিভিউ`}
              referrerPolicy="no-referrer"
            />
          </div>

          <div className="img-upload-preview-body">
            <div className="img-upload-status-line">
              <CheckCircle2 size={15} aria-hidden="true" />
              <span>
                {uploading ? 'নতুন ছবি WebP-তে আপলোড হচ্ছে...' : 'ছবি WebP ফরম্যাটে যুক্ত আছে'}
              </span>
            </div>

            {uploadStats && (
              <div className="img-upload-meta-line tabular">
                <span>
                  {toBanglaDigits(uploadStats.width)}×{toBanglaDigits(uploadStats.height)} px
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {formatBytesBangla(uploadStats.originalSize)} → {formatBytesBangla(uploadStats.optimizedSize)}
                </span>
                {uploadStats.savedPercent > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="img-upload-saved-note">
                      {toBanglaDigits(uploadStats.savedPercent)}% সাশ্রয়
                    </span>
                  </>
                )}
              </div>
            )}

            <div className="img-upload-preview-actions">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploading ? (
                  <Loader2 size={13} className="img-upload-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw size={13} aria-hidden="true" />
                )}
                <span>{uploading ? 'আপলোড হচ্ছে...' : 'ছবি পরিবর্তন করুন'}</span>
              </button>

              {allowClear && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ color: 'var(--danger)' }}
                  disabled={uploading}
                  onClick={() => {
                    if (trimmedUrl && draftUrlsRef.current.has(trimmedUrl)) {
                      void discardUnusedDraftUrl(trimmedUrl);
                    }
                    setUploadStats(null);
                    setUploadError('');
                    onChange('');
                  }}
                >
                  <Trash2 size={13} aria-hidden="true" />
                  <span>মুছুন</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {helperText && (
        <span style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>{helperText}</span>
      )}

      {uploadError && (
        <div className="img-upload-error-box" role="alert">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
            <AlertCircle size={15} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
            <span>{uploadError}</span>
          </div>
          {needsConfig && onOpenGitHubConfig && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ marginTop: '8px' }}
              onClick={onOpenGitHubConfig}
            >
              GitHub ইমেজ কনফিগ সেট করুন
            </button>
          )}
        </div>
      )}
    </div>
  );
}
