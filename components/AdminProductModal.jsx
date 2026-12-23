'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { motion } from 'motion/react';
import { EASE_EDITORIAL } from './MotionPrimitives';
import { buildAdminHeaders } from '@/lib/adminClient';
import { hasNonAsciiChars, slugify, validateAsciiSlugInput } from '@/lib/commerce';
import { AdminImageUploadField } from './AdminImageUploadField';

export function AdminProductModal({
  product,
  categories,
  token,
  currencySymbol = '৳',
  onClose,
  onSaved,
  onUnauthorized,
  onOpenGitHubConfig,
}) {
  const isEditing = Boolean(product?.id);
  const initialCatId =
    product?.category_id || (categories[0] ? categories[0].id : '');

  const [name, setName] = useState(product?.name || '');
  const [englishName, setEnglishName] = useState(product?.english_name || '');
  const [slug, setSlug] = useState(product?.slug || '');
  const [slugTouched, setSlugTouched] = useState(Boolean(product?.id));
  const [categoryId, setCategoryId] = useState(String(initialCatId));
  const [subcategoryId, setSubcategoryId] = useState(
    product?.subcategory_id ? String(product.subcategory_id) : ''
  );
  const [priceTaka, setPriceTaka] = useState(
    product?.price != null ? String(product.price) : ''
  );
  const [compareAtPriceTaka, setCompareAtPriceTaka] = useState(
    product?.compare_at_price != null && Number(product.compare_at_price) > 0
      ? String(product.compare_at_price)
      : ''
  );
  const [stock, setStock] = useState(
    product?.stock != null ? String(product.stock) : '10'
  );
  const [imageUrl, setImageUrl] = useState(product?.image_url || '');
  const [shortDescription, setShortDescription] = useState(product?.short_description || '');
  const [description, setDescription] = useState(product?.description || '');
  const [isFeatured, setIsFeatured] = useState(Boolean(product?.is_featured));
  const [isActive, setIsActive] = useState(product?.is_active !== false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const selectedCategory = categories.find((c) => String(c.id) === String(categoryId));
  const availableSubs = selectedCategory?.subcategories || [];

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const parsedPrice = Number(priceTaka);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError('সঠিক মূল্য (টাকায়) লিখুন।');
      return;
    }

    const trimmedCompare = compareAtPriceTaka.trim();
    const parsedCompare = trimmedCompare ? Number(trimmedCompare) : null;
    if (trimmedCompare && (!Number.isFinite(parsedCompare) || parsedCompare <= parsedPrice)) {
      setError('ডিসকাউন্ট দেখাতে আগের মূল্য বর্তমান মূল্যের চেয়ে বেশি হতে হবে।');
      return;
    }

    const trimmedSlug = slug.trim();
    const prevProductSlug = String(product?.slug || '').trim();
    const keepsLegacySlug =
      isEditing &&
      Boolean(trimmedSlug) &&
      hasNonAsciiChars(prevProductSlug) &&
      trimmedSlug === prevProductSlug;
    const slugCheck = validateAsciiSlugInput(trimmedSlug);
    if (!slugCheck.ok && !keepsLegacySlug) {
      setError(slugCheck.error);
      return;
    }

    const payload = {
      name,
      english_name: englishName.trim(),
      slug: slug.trim(),
      category_id: Number(categoryId),
      subcategory_id: subcategoryId ? Number(subcategoryId) : null,
      price: Math.round(parsedPrice * 100) / 100,
      compare_at_price:
        parsedCompare !== null ? Math.round(parsedCompare * 100) / 100 : null,
      stock: Math.floor(Number(stock) || 0),
      image_url: imageUrl.trim(),
      short_description: shortDescription.trim(),
      description,
      is_featured: isFeatured,
      is_active: isActive,
    };

    setSaving(true);
    try {
      const endpoint = isEditing
        ? `/api/admin/products/${product.id}`
        : '/api/admin/products';
      const method = isEditing ? 'PUT' : 'POST';
      const res = await fetch(endpoint, {
        method,
        credentials: 'same-origin',
        headers: buildAdminHeaders(token, { 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.status === 401) {
        setSaving(false);
        if (onUnauthorized) onUnauthorized(data?.error);
        return;
      }
      if (!res.ok) {
        setError(data?.error || 'পণ্য সংরক্ষণ করা যায়নি।');
        setSaving(false);
        return;
      }
      onSaved(data.product);
    } catch {
      setError('নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।');
      setSaving(false);
    }
  }

  return (
    <motion.div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        className="modal-card"
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.98 }}
        transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
      >
        <div className="modal-header">
          <h2 id="product-modal-title" className="panel-heading" style={{ fontSize: '20px', margin: 0 }}>
            {isEditing ? 'পণ্য সম্পাদনা করুন' : 'নতুন পণ্য যোগ করুন'}
          </h2>
          <button
            type="button"
            className="drawer-close-btn"
            onClick={onClose}
            aria-label="বন্ধ করুন"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div className="alert-box is-error" role="alert" style={{ marginBottom: '16px' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-grid">
          <div className="field-group">
            <label htmlFor="prod_name" className="field-label">
              পণ্যের নাম *
            </label>
            <input
              id="prod_name"
              type="text"
              className="field-input"
              value={name}
              onChange={(e) => {
                const nextName = e.target.value;
                setName(nextName);
                if (!isEditing && !slugTouched && !englishName.trim()) {
                  const ascii = slugify(nextName);
                  setSlug(ascii.length >= 2 ? ascii : '');
                }
              }}
              required
              placeholder="যেমন: সিরামিক টেবিল ল্যাম্প"
            />
          </div>

          <div className="field-group">
            <label htmlFor="prod_english_name" className="field-label">
              পণ্যের ইংরেজি নাম ও কীওয়ার্ড <span className="field-optional">(ঐচ্ছিক)</span>
            </label>
            <input
              id="prod_english_name"
              type="text"
              className="field-input"
              value={englishName}
              onChange={(e) => {
                const nextEng = e.target.value;
                setEnglishName(nextEng);
                if (!isEditing && !slugTouched) {
                  const ascii = slugify(nextEng || name);
                  setSlug(ascii.length >= 2 ? ascii : '');
                }
              }}
              maxLength={200}
              placeholder="যেমন: Ceramic Table Lamp desk light"
            />
            <span style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>
              শুধুমাত্র সার্চের জন্য ব্যবহৃত হবে — ক্রেতারা ওয়েবসাইটে এটি দেখবেন না।
            </span>
          </div>

          <div className="field-group">
            <label htmlFor="prod_slug" className="field-label">
              ইউআরএল স্লাগ (Slug — ইংরেজিতে) <span className="field-optional">(ঐচ্ছিক)</span>
            </label>
            <input
              id="prod_slug"
              type="text"
              className="field-input"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              placeholder="যেমন: ceramic-table-lamp"
            />
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                fontSize: '12px',
                color: 'var(--ink-muted)',
              }}
            >
              <span>
                লিংক:{' '}
                <code>
                  /products/{slugify(slug) || (isEditing ? product.slug || product.id : 'auto-slug')}
                </code>
              </span>
              {isEditing && product?.sku ? (
                <span className="tabular">
                  অটো SKU: <strong>{product.sku}</strong>
                </span>
              ) : (
                <span>পণ্য কোড (SKU) সংরক্ষণের সময় স্বয়ংক্রিয়ভাবে তৈরি হবে</span>
              )}
            </div>
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="prod_cat" className="field-label">
                মূল ক্যাটাগরি *
              </label>
              <select
                id="prod_cat"
                className="field-select"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setSubcategoryId('');
                }}
                required
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="prod_sub" className="field-label">
                সাব-ক্যাটাগরি <span className="field-optional">(ঐচ্ছিক)</span>
              </label>
              <select
                id="prod_sub"
                className="field-select"
                value={subcategoryId}
                onChange={(e) => setSubcategoryId(e.target.value)}
              >
                <option value="">নির্বাচন করুন...</option>
                {availableSubs.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="prod_price" className="field-label">
                বর্তমান মূল্য ({currencySymbol} টাকায়) *
              </label>
              <input
                id="prod_price"
                type="number"
                step="0.01"
                min="0"
                className="field-input tabular"
                value={priceTaka}
                onChange={(e) => setPriceTaka(e.target.value)}
                required
                placeholder="যেমন: 2450"
              />
            </div>

            <div className="field-group">
              <label htmlFor="prod_compare_price" className="field-label">
                আগের মূল্য <span className="field-optional">(ডিসকাউন্ট দেখাতে)</span>
              </label>
              <input
                id="prod_compare_price"
                type="number"
                step="0.01"
                min="0"
                className="field-input tabular"
                value={compareAtPriceTaka}
                onChange={(e) => setCompareAtPriceTaka(e.target.value)}
                placeholder="যেমন: 2950"
              />
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="prod_stock" className="field-label">
              স্টকের পরিমাণ *
            </label>
            <input
              id="prod_stock"
              type="number"
              min="0"
              step="1"
              className="field-input tabular"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              required
            />
          </div>

          <AdminImageUploadField
            id="prod_img_url"
            label="পণ্যের ছবি"
            target="product"
            hint={englishName || slug || name}
            value={imageUrl}
            onChange={setImageUrl}
            token={token}
            previewVariant="square"
            helperText="আপলোড করার সাথে সাথেই ছবি অটোমেটিক উচ্চ-মানের WebP ফরম্যাটে সেভ হবে।"
            onUnauthorized={onUnauthorized}
            onOpenGitHubConfig={onOpenGitHubConfig}
          />

          <div className="field-group">
            <label htmlFor="prod_short_desc" className="field-label">
              সংক্ষিপ্ত বিবরণ (Short Description)
            </label>
            <textarea
              id="prod_short_desc"
              className="field-textarea"
              rows={2}
              style={{ minHeight: '72px' }}
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              placeholder="পণ্যের মূল হাইলাইট ১–২ লাইনে লিখুন..."
            />
            <span style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>
              পণ্যের বিস্তারিত পেজে দামের ঠিক নিচে এই সংক্ষিপ্ত বিবরণ দেখাবে।
            </span>
          </div>

          <div className="field-group">
            <label htmlFor="prod_desc" className="field-label">
              বিস্তারিত বিবরণ (Description)
            </label>
            <textarea
              id="prod_desc"
              className="field-textarea"
              rows={5}
              style={{ minHeight: '120px' }}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="পণ্যের উপাদান, মাপ, বৈশিষ্ট্য ও ব্যবহারবিধি বিস্তারিত লিখুন..."
            />
            <span style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>
              পণ্যের পেজের নিচে &quot;বিবরণ&quot; ট্যাবে এই পূর্ণাঙ্গ বিবরণ দেখাবে।
            </span>
          </div>

          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
              />
              <span>বিশেষ পণ্য হিসেবে দেখান</span>
            </label>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              <span>ওয়েবসাইটে সক্রিয় রাখুন</span>
            </label>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '10px',
              paddingTop: '12px',
              borderTop: '1px solid var(--border-subtle)',
            }}
          >
            <button type="button" className="btn btn-outline" onClick={onClose}>
              বাতিল
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'সংরক্ষণ হচ্ছে...' : isEditing ? 'পরিবর্তন সংরক্ষণ করুন' : 'পণ্য যোগ করুন'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
