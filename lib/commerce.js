export const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'shipped',
  'delivered',
  'cancelled',
];

export const ORDER_STATUS_LABELS = {
  pending: 'অপেক্ষমাণ',
  confirmed: 'নিশ্চিত হয়েছে',
  shipped: 'ডেলিভারির পথে',
  delivered: 'ডেলিভারি সম্পন্ন',
  cancelled: 'বাতিল হয়েছে',
};

export function getOrderStatusStockAction(prevStatus, nextStatus) {
  const prev = String(prevStatus || '').trim().toLowerCase();
  const next = String(nextStatus || '').trim().toLowerCase();
  if (!next || prev === next) return 'none';
  if (prev !== 'cancelled' && next === 'cancelled') return 'restore';
  if (prev === 'cancelled' && next !== 'cancelled') return 'deduct';
  return 'none';
}

const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBanglaDigits(value) {
  return String(value ?? '').replace(/\d/g, (digit) => BANGLA_DIGITS[Number(digit)]);
}

export function roundMoney(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Formats amount directly in BDT Taka into crisp Bangla currency string.
 * Example: 2450 -> "৳২,৪৫০", 125.5 -> "৳১২৫.৫০", 0 -> "৳০"
 */
export function formatCurrency(amount, currencySymbol = '৳') {
  const safeAmount = Number.isFinite(Number(amount)) ? roundMoney(Number(amount)) : 0;
  const hasFraction = Math.abs(safeAmount - Math.trunc(safeAmount)) > 0.001;
  const formattedEnglish = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  }).format(safeAmount);
  return `${currencySymbol}${toBanglaDigits(formattedEnglish)}`;
}

/**
 * Create URL-safe lowercase ASCII slug (`a-z0-9-` only, never Bangla/non-ASCII).
 */
export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s_-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

export function hasNonAsciiChars(raw) {
  return /[^\x00-\x7F]/.test(String(raw || ''));
}

export function validateAsciiSlugInput(rawSlug, options = {}) {
  const required = Boolean(options?.required);
  const maxLength = Number(options?.maxLength) > 0 ? Number(options.maxLength) : 120;
  const raw = String(rawSlug || '').trim();

  if (!raw) {
    if (required) {
      return { ok: false, error: 'অনুগ্রহ করে ইংরেজিতে একটি স্লাগ (Slug) লিখুন।' };
    }
    return { ok: true, empty: true, slug: '' };
  }

  if (hasNonAsciiChars(raw)) {
    return {
      ok: false,
      error:
        'স্লাগ (Slug) অবশ্যই ইংরেজি ছোট হাতের অক্ষর (a-z), সংখ্যা (0-9) এবং হাইফেন (-) দিয়ে লিখতে হবে। বাংলা অক্ষর ব্যবহার করা যাবে না।',
    };
  }

  const slug = slugify(raw).slice(0, maxLength).replace(/^-+|-+$/g, '');
  if (slug.length < 2) {
    return {
      ok: false,
      error: 'স্লাগ (Slug) কমপক্ষে ২ অক্ষরের ইংরেজি অক্ষর বা সংখ্যা হতে হবে (যেমন: home-decor)।',
    };
  }

  return { ok: true, empty: false, slug };
}

export function makeCategorySlug(name, fallbackId = '', prefix = 'cat') {
  const ascii = slugify(name);
  if (ascii && ascii.length >= 2) return ascii;
  const cleanId = String(fallbackId || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
  if (cleanId) {
    return `${prefix}-${cleanId}`;
  }
  const token = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${token}`;
}

export function makeSubcategorySlug(name, fallbackId = '') {
  return makeCategorySlug(name, fallbackId, 'sub');
}

const AUTO_SKU_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateAutoSku(prefix = 'PB') {
  const cleanPrefix =
    String(prefix || 'PB')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '') || 'PB';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += AUTO_SKU_ALPHABET[Math.floor(Math.random() * AUTO_SKU_ALPHABET.length)];
  }
  return `${cleanPrefix}-${code}`;
}

export function makeProductSlug({ slug = '', english_name = '', name = '', sku = '' } = {}) {
  const candidates = [slug, english_name, name, sku];
  for (const candidate of candidates) {
    const ascii = slugify(candidate).slice(0, 120).replace(/^-+|-+$/g, '');
    if (ascii && ascii.length >= 2) {
      return ascii;
    }
  }
  const token = Math.random().toString(36).slice(2, 7);
  return `pb-${token}`;
}

export function isSafeImageUrl(url) {
  if (!url || typeof url !== 'string') return true;
  const trimmed = url.trim();
  if (trimmed === '') return true;
  if (
    (trimmed.startsWith('/images/') || trimmed.startsWith('/assets/')) &&
    !trimmed.includes('..')
  ) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function filterAndSortProducts(products, options = {}) {
  const {
    search = '',
    categoryId = null,
    subcategoryId = null,
    sort = 'featured',
    includeInactive = false,
  } = options;

  const query = String(search || '').trim().toLowerCase();
  const catNum = categoryId ? Number(categoryId) : null;
  const subNum = subcategoryId ? Number(subcategoryId) : null;

  let filtered = (products || []).filter((product) => {
    if (!includeInactive && product.is_active === false) {
      return false;
    }
    if (catNum && Number(product.category_id) !== catNum) {
      return false;
    }
    if (subNum && Number(product.subcategory_id) !== subNum) {
      return false;
    }
    if (query) {
      const tokens = query.split(/\s+/).filter(Boolean);
      const haystack = [
        product.name,
        product.english_name,
        product.sku,
        product.description,
        product.category_name,
        product.category_slug,
        product.subcategory_name,
        product.subcategory_slug,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      const matchesAll = tokens.every((token) => haystack.includes(token));
      if (!matchesAll) {
        return false;
      }
    }
    return true;
  });

  filtered = [...filtered];
  if (sort === 'price_asc') {
    filtered.sort((a, b) => Number(a.price) - Number(b.price));
  } else if (sort === 'price_desc') {
    filtered.sort((a, b) => Number(b.price) - Number(a.price));
  } else if (sort === 'newest') {
    filtered.sort(
      (a, b) =>
        new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );
  } else {
    filtered.sort((a, b) => {
      const featDiff = (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0);
      if (featDiff !== 0) return featDiff;
      return Number(a.id) - Number(b.id);
    });
  }

  return filtered;
}

export function parsePriceFilterInput(raw) {
  const normalized = String(raw ?? '')
    .trim()
    .replace(/[০-৯]/g, (digit) => String(BANGLA_DIGITS.indexOf(digit)))
    .replace(/,/g, '')
    .replace(/৳/g, '')
    .trim();
  if (!normalized) return null;
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) return null;
  return roundMoney(num);
}

export function filterProductsByPriceRange(products, { minPrice = '', maxPrice = '' } = {}) {
  const parsedMin = parsePriceFilterInput(minPrice);
  const parsedMax = parsePriceFilterInput(maxPrice);

  let low = parsedMin;
  let high = parsedMax;
  if (low !== null && high !== null && low > high) {
    const tmp = low;
    low = high;
    high = tmp;
  }

  return (products || []).filter((product) => {
    if (!product || product.is_active === false) return false;
    const price = Number(product.price);
    if (!Number.isFinite(price)) return false;
    if (low !== null && price < low) return false;
    if (high !== null && price > high) return false;
    return true;
  });
}

export const ALL_CATEGORIES_SLUG = 'all-categories';
export const ALL_CATEGORIES_DEFAULT_NAME = 'সকল ক্যাটাগরি';
export const ALL_CATEGORIES_DEFAULT_DESCRIPTION =
  'সব ক্যাটাগরি ও সাব-ক্যাটাগরির সকল পণ্য এক জায়গায় দেখুন।';

export function isSystemAllCategory(cat) {
  if (!cat || typeof cat !== 'object') return false;
  return (
    Boolean(cat.is_system) ||
    String(cat.slug || '').trim().toLowerCase() === ALL_CATEGORIES_SLUG
  );
}

export function sortCategoriesWithAllFirst(categories) {
  const list = Array.isArray(categories) ? categories : [];
  const systemItems = [];
  const regularItems = [];
  for (const cat of list) {
    if (isSystemAllCategory(cat)) {
      systemItems.push(cat);
    } else {
      regularItems.push(cat);
    }
  }
  return [...systemItems, ...regularItems];
}

/**
 * Computes responsive category shelf rows/columns:
 * - If all items fit in 1 row (count <= cardsPerRow): 1 row, no scroll.
 * - If all items fit in 2 rows (count <= cardsPerRow * 2): 2 rows filled row-first, no scroll.
 * - If items exceed 2 rows: 2 rows split evenly (ceil(count / 2) cols) with synchronized horizontal scroll.
 */
export function computeCategoryShelfLayout({
  totalCount,
  containerWidth,
  cardWidth,
  gap = 12,
}) {
  const count = Math.max(0, Math.floor(Number(totalCount) || 0));
  const width = Number(containerWidth) || 0;
  const itemW = Number(cardWidth) || 0;
  const g = Math.max(0, Number(gap) || 0);

  if (count === 0) {
    return { rows: 1, columns: 0, cardsPerRow: 0, needsScroll: false };
  }
  if (width <= 0 || itemW <= 0) {
    return { rows: 1, columns: count, cardsPerRow: count, needsScroll: false };
  }

  const cardsPerRow = Math.max(1, Math.floor((width + g + 0.01) / (itemW + g)));

  if (count <= cardsPerRow) {
    return {
      rows: 1,
      columns: count,
      cardsPerRow,
      needsScroll: false,
    };
  }

  if (count <= cardsPerRow * 2) {
    return {
      rows: 2,
      columns: cardsPerRow,
      cardsPerRow,
      needsScroll: false,
    };
  }

  return {
    rows: 2,
    columns: Math.ceil(count / 2),
    cardsPerRow,
    needsScroll: true,
  };
}

export function computeReferralPercent(orderAmount, commission) {
  const base = Number(orderAmount);
  const comm = Number(commission);
  if (!Number.isFinite(base) || base <= 0 || !Number.isFinite(comm) || comm <= 0) {
    return 0;
  }
  return Math.round((comm / base) * 100 * 10) / 10;
}

export function formatReferralPercent(orderAmount, commission) {
  const pct = computeReferralPercent(orderAmount, commission);
  return `${toBanglaDigits(pct)}%`;
}

export function applyReferralRatePlaceholder(text, rateText) {
  const raw = String(text ?? '');
  const cleanRate = String(rateText ?? '0%').trim();
  const normalizedRate = cleanRate.endsWith('%') ? cleanRate : `${cleanRate}%`;
  return raw.replace(/\{(?:rate|percent)\}(?:\s*%)?/gi, normalizedRate);
}

export function isSafeMarqueeUrl(raw) {
  const value = String(raw ?? '').trim();
  if (!value) return true;
  if (value.startsWith('#')) return true;
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateOffersGuidePayload(payload = {}) {
  const cleanField = (key, max, required = false, label = '') => {
    const value = String(payload?.[key] ?? '').trim().slice(0, max);
    if (required && !value) {
      return { ok: false, error: `${label} খালি রাখা যাবে না।` };
    }
    return { ok: true, value };
  };

  const title = cleanField('offers_guide_title', 160, true, 'পেজের শিরোনাম');
  if (!title.ok) return title;
  const subtitle = cleanField('offers_guide_subtitle', 260, false);
  const referralTitle = cleanField(
    'offers_guide_referral_title',
    140,
    true,
    'রেফারেল অংশের শিরোনাম'
  );
  if (!referralTitle.ok) return referralTitle;
  const referralBody = cleanField(
    'offers_guide_referral_body',
    10000,
    true,
    'রেফারেল অংশের বিবরণ'
  );
  if (!referralBody.ok) return referralBody;
  const couponTitle = cleanField(
    'offers_guide_coupon_title',
    140,
    true,
    'কুপন অংশের শিরোনাম'
  );
  if (!couponTitle.ok) return couponTitle;
  const couponBody = cleanField(
    'offers_guide_coupon_body',
    10000,
    true,
    'কুপন অংশের বিবরণ'
  );
  if (!couponBody.ok) return couponBody;
  const note = cleanField('offers_guide_note', 400, false);

  return {
    ok: true,
    clean: {
      offers_guide_title: title.value,
      offers_guide_subtitle: subtitle.value,
      offers_guide_referral_title: referralTitle.value,
      offers_guide_referral_body: referralBody.value,
      offers_guide_coupon_title: couponTitle.value,
      offers_guide_coupon_body: couponBody.value,
      offers_guide_note: note.value,
    },
  };
}

/**
 * Normalizes a persisted cart item so legacy localStorage items seamlessly migrate
 * into clean Taka (`price`) and `stock` fields.
 */
export function normalizeCartItem(raw) {
  if (!raw || !raw.id) return null;
  const legacyCentsKey = 'price_' + 'cents';
  const legacyStockKey = 'stock_' + 'quantity';
  const rawPrice =
    raw.price !== undefined
      ? Number(raw.price)
      : raw[legacyCentsKey] !== undefined
        ? Number(raw[legacyCentsKey]) / 100
        : 0;
  const rawStock =
    raw.stock !== undefined
      ? Number(raw.stock)
      : raw[legacyStockKey] !== undefined
        ? Number(raw[legacyStockKey])
        : 99;
  const maxStock = Number.isFinite(rawStock) && rawStock >= 0 ? Math.floor(rawStock) : 99;
  if (maxStock <= 0) return null;
  const qty = Math.max(1, Math.min(maxStock, Math.floor(Number(raw.quantity) || 1)));
  return {
    id: Number(raw.id),
    name: String(raw.name || ''),
    sku: String(raw.sku || ''),
    price: roundMoney(Math.max(0, Number.isFinite(rawPrice) ? rawPrice : 0)),
    image_url: String(raw.image_url || ''),
    category_name: String(raw.category_name || ''),
    stock: maxStock,
    quantity: qty,
  };
}

export function cartReducer(items, action) {
  const list = Array.isArray(items) ? items : [];
  switch (action.type) {
    case 'ADD': {
      const { product, quantity = 1 } = action;
      if (!product || !product.id) return list;
      const qtyToAdd = Math.max(1, Math.min(99, Math.floor(Number(quantity) || 1)));
      const hasNumericStock =
        product.stock !== undefined &&
        product.stock !== null &&
        product.stock !== '' &&
        Number.isFinite(Number(product.stock));
      const maxStock = hasNumericStock ? Math.max(0, Math.floor(Number(product.stock))) : 99;
      if (maxStock <= 0) return list;
      const existing = list.find((i) => Number(i.id) === Number(product.id));
      if (existing) {
        return list.map((i) =>
          Number(i.id) === Number(product.id)
            ? { ...i, stock: maxStock, quantity: Math.min(maxStock, i.quantity + qtyToAdd) }
            : i
        );
      }
      return [
        ...list,
        {
          id: Number(product.id),
          name: String(product.name),
          sku: String(product.sku || ''),
          price: roundMoney(Math.max(0, Number(product.price) || 0)),
          image_url: String(product.image_url || ''),
          category_name: String(product.category_name || ''),
          stock: maxStock,
          quantity: Math.min(maxStock, qtyToAdd),
        },
      ];
    }
    case 'SET_QTY': {
      const id = Number(action.id);
      const nextQty = Math.floor(Number(action.quantity) || 0);
      if (nextQty <= 0) {
        return list.filter((i) => Number(i.id) !== id);
      }
      return list.map((i) => {
        if (Number(i.id) !== id) return i;
        const cap = i.stock > 0 ? i.stock : 99;
        return { ...i, quantity: Math.min(cap, nextQty) };
      });
    }
    case 'REMOVE': {
      const id = Number(action.id);
      return list.filter((i) => Number(i.id) !== id);
    }
    case 'CLEAR':
      return [];
    case 'HYDRATE':
      return Array.isArray(action.items)
        ? action.items.map(normalizeCartItem).filter(Boolean)
        : [];
    case 'SYNC_CATALOG': {
      const catalog = Array.isArray(action.products) ? action.products : [];
      if (catalog.length === 0 || list.length === 0) return list;
      const byId = new Map(catalog.map((p) => [Number(p.id), p]));
      let changed = false;
      const next = [];
      for (const item of list) {
        const fresh = byId.get(Number(item.id));
        if (!fresh) {
          next.push(item);
          continue;
        }
        if (fresh.is_active === false) {
          changed = true;
          continue;
        }
        const nextPrice = roundMoney(Math.max(0, Number(fresh.price) || 0));
        const hasFreshStock =
          fresh.stock !== undefined &&
          fresh.stock !== null &&
          fresh.stock !== '' &&
          Number.isFinite(Number(fresh.stock));
        const nextStock = hasFreshStock ? Math.max(0, Math.floor(Number(fresh.stock))) : 99;
        if (nextStock <= 0) {
          changed = true;
          continue;
        }
        const nextQty = Math.max(1, Math.min(nextStock, Math.floor(Number(item.quantity) || 1)));
        const nextName = String(fresh.name || item.name || '');
        const nextImg = fresh.image_url !== undefined ? String(fresh.image_url || '') : item.image_url;
        const nextCat =
          fresh.category_name !== undefined ? String(fresh.category_name || '') : item.category_name;
        if (
          nextPrice !== item.price ||
          nextStock !== item.stock ||
          nextQty !== item.quantity ||
          nextName !== item.name ||
          nextImg !== item.image_url ||
          nextCat !== item.category_name
        ) {
          changed = true;
          next.push({
            ...item,
            name: nextName,
            price: nextPrice,
            stock: nextStock,
            quantity: nextQty,
            image_url: nextImg,
            category_name: nextCat,
          });
        } else {
          next.push(item);
        }
      }
      return changed ? next : list;
    }
    default:
      return list;
  }
}

export function getCartSummary(items) {
  const list = Array.isArray(items) ? items : [];
  let itemCount = 0;
  let subtotal = 0;
  for (const item of list) {
    const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    const price = Math.max(0, Number(item.price) || 0);
    itemCount += qty;
    subtotal = roundMoney(subtotal + qty * price);
  }
  return {
    itemCount,
    subtotal,
    delivery: 0,
    total: subtotal,
  };
}

export function normalizePhoneDigits(raw) {
  const ascii = String(raw || '').replace(/[০-৯]/g, (d) =>
    String(BANGLA_DIGITS.indexOf(d))
  );
  return ascii.replace(/\D/g, '');
}

export const BD_PHONE_ERROR =
  'সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর লিখুন (01 দিয়ে শুরু, যেমন: 01712345678)।';

export function isValidBangladeshiPhone(raw) {
  const digits = normalizePhoneDigits(raw);
  return /^01\d{9}$/.test(digits);
}

export function normalizeReferralNumber(raw) {
  const digits = normalizePhoneDigits(raw);
  if (!digits) return '';
  return digits.slice(0, 20);
}

export function validateCheckoutPayload(payload) {
  const errors = {};
  const customer_name = String(payload?.customer_name || '').trim();
  const customer_phone = String(payload?.customer_phone || '').trim();
  const delivery_address = String(payload?.delivery_address || '').trim();
  const order_notes = String(payload?.order_notes || '').trim();
  const rawReferral = String(payload?.referral_number || '').trim();
  const referral_number = normalizeReferralNumber(rawReferral);
  const items = Array.isArray(payload?.items) ? payload.items : [];

  if (customer_name.length < 2) {
    errors.customer_name = 'অনুগ্রহ করে আপনার সম্পূর্ণ নাম লিখুন।';
  } else if (customer_name.length > 140) {
    errors.customer_name = 'নাম সর্বোচ্চ ১৪০ অক্ষরের মধ্যে হতে হবে।';
  }

  const customerDigits = normalizePhoneDigits(customer_phone);

  if (!isValidBangladeshiPhone(customer_phone)) {
    errors.customer_phone = BD_PHONE_ERROR;
  }

  if (rawReferral.length > 0 && !isValidBangladeshiPhone(rawReferral)) {
    errors.referral_number = 'সঠিক ১১ ডিজিটের বাংলাদেশি রেফারেল নম্বর লিখুন (01 দিয়ে শুরু) অথবা ফাঁকা রাখুন।';
  } else if (
    rawReferral.length > 0 &&
    referral_number &&
    customerDigits &&
    referral_number === customerDigits
  ) {
    errors.referral_number =
      'নিজের মোবাইল নম্বর রেফারেল নম্বর হিসেবে ব্যবহার করা যাবে না। অন্য কারো নম্বর দিন অথবা ফাঁকা রাখুন।';
  }

  if (delivery_address.length === 0) {
    errors.delivery_address = 'অনুগ্রহ করে ডেলিভারি ঠিকানা লিখুন।';
  } else if (delivery_address.length > 600) {
    errors.delivery_address = 'ডেলিভারি ঠিকানা অনেক বড় হয়েছে।';
  }

  if (order_notes.length > 500) {
    errors.order_notes = 'অর্ডার নোট সর্বোচ্চ ৫০০ অক্ষরের মধ্যে লিখুন।';
  }

  if (items.length === 0) {
    errors.items = 'আপনার ব্যাগ খালি। অর্ডার করার আগে কমপক্ষে একটি পণ্য যোগ করুন।';
  }

  const cleanItems = items.map((entry) => {
    const cleanEntry = {
      product_id: Number(entry?.product_id ?? entry?.id),
      quantity: Math.floor(Number(entry?.quantity) || 0),
    };
    if (
      entry?.expected_price !== undefined &&
      entry?.expected_price !== null &&
      entry?.expected_price !== ''
    ) {
      const parsedExpected = Number(entry.expected_price);
      if (Number.isFinite(parsedExpected)) {
        cleanEntry.expected_price = roundMoney(parsedExpected);
      }
    }
    return cleanEntry;
  });

  const rawExpectedDelivery = payload?.expected_delivery_charge;
  const expected_delivery_charge =
    rawExpectedDelivery !== undefined &&
    rawExpectedDelivery !== null &&
    rawExpectedDelivery !== '' &&
    Number.isFinite(Number(rawExpectedDelivery))
      ? roundMoney(Number(rawExpectedDelivery))
      : undefined;

  const rawZone = String(payload?.delivery_zone || 'inside_dhaka').trim().toLowerCase();
  const delivery_zone = rawZone === 'outside_dhaka' ? 'outside_dhaka' : 'inside_dhaka';
  const coupon_code = String(payload?.coupon_code || '').trim().toUpperCase().slice(0, 50);

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    clean: {
      customer_name,
      customer_phone,
      delivery_address,
      order_notes,
      referral_number,
      delivery_zone,
      coupon_code,
      expected_delivery_charge,
      items: cleanItems,
    },
  };
}

export function calculateOrderTotals(requestedItems, catalogById) {
  if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
    return { ok: false, error: 'অর্ডারে কমপক্ষে একটি পণ্য থাকতে হবে।' };
  }

  const mergedByProductId = new Map();
  for (const entry of requestedItems) {
    const productId = Number(entry?.product_id ?? entry?.id);
    const qty = Math.floor(Number(entry?.quantity));
    if (!Number.isInteger(productId) || productId <= 0 || !Number.isInteger(qty) || qty <= 0) {
      return { ok: false, error: 'ব্যাগে অবৈধ পণ্য বা পরিমাণ রয়েছে।' };
    }
    mergedByProductId.set(productId, (mergedByProductId.get(productId) || 0) + qty);
  }

  const lineItems = [];
  let subtotal = 0;

  for (const [productId, quantity] of mergedByProductId.entries()) {
    const product = catalogById.get(productId);
    if (!product || product.is_active === false) {
      return { ok: false, error: `পণ্য #${toBanglaDigits(productId)} বর্তমানে পাওয়া যাচ্ছে না।` };
    }
    if (Number(product.stock) < quantity) {
      return {
        ok: false,
        error: `"${product.name}" পণ্যটির মাত্র ${toBanglaDigits(product.stock)}টি স্টকে রয়েছে।`,
      };
    }
    const rawUnitPrice = Number(product.price);
    if (!Number.isFinite(rawUnitPrice) || rawUnitPrice <= 0) {
      return {
        ok: false,
        error: `"${product.name}" পণ্যটির মূল্য সঠিকভাবে নির্ধারিত নেই।`,
      };
    }
    const unitPrice = roundMoney(rawUnitPrice);
    const lineTotal = roundMoney(unitPrice * quantity);
    subtotal = roundMoney(subtotal + lineTotal);
    lineItems.push({
      product_id: productId,
      product_name: String(product.name),
      unit_price: unitPrice,
      quantity,
      line_total: lineTotal,
    });
  }

  return {
    ok: true,
    lineItems,
    subtotal,
  };
}

/**
 * Verifies that any client-displayed expected prices / delivery charge match
 * the authoritative server database values before committing an order.
 */
export function validateCheckoutPriceSync(
  requestedItems,
  catalogById,
  expectedDeliveryCharge,
  serverDeliveryCharge
) {
  const mismatches = [];

  for (const entry of Array.isArray(requestedItems) ? requestedItems : []) {
    if (
      entry?.expected_price === undefined ||
      entry?.expected_price === null ||
      entry?.expected_price === ''
    ) {
      continue;
    }
    const productId = Number(entry?.product_id ?? entry?.id);
    const expectedPrice = roundMoney(Number(entry.expected_price));
    const product = catalogById.get(productId);
    if (!product) continue;
    const serverPrice = roundMoney(Number(product.price));
    if (!Number.isFinite(expectedPrice) || Math.abs(expectedPrice - serverPrice) > 0.009) {
      mismatches.push({
        product_id: productId,
        name: String(product.name),
        expected_price: expectedPrice,
        server_price: serverPrice,
      });
    }
  }

  const hasExpectedDelivery =
    expectedDeliveryCharge !== undefined &&
    expectedDeliveryCharge !== null &&
    expectedDeliveryCharge !== '' &&
    Number.isFinite(Number(expectedDeliveryCharge));
  const deliveryMismatch =
    hasExpectedDelivery &&
    Math.abs(roundMoney(Number(expectedDeliveryCharge)) - roundMoney(Number(serverDeliveryCharge) || 0)) >
      0.009;

  if (mismatches.length > 0 || deliveryMismatch) {
    return {
      ok: false,
      priceChanged: true,
      deliveryMismatch,
      mismatches,
    };
  }

  return { ok: true, priceChanged: false, deliveryMismatch: false, mismatches: [] };
}

/**
 * Given a commission rule in BDT Taka (orderAmount -> commission), calculates
 * proportional order value to deduct when paying out payoutAmount.
 * Example: Rule ৳100 -> ৳20 (20%). Paying ৳100 commission deducts ৳500 order value.
 */
export function computePayoutDeduction(
  payoutAmount,
  remainingOrderValue,
  ruleOrderAmount = 100,
  ruleCommission = 20
) {
  const safeAmount = Math.max(0, roundMoney(Number(payoutAmount) || 0));
  const safeRemainingOrder = Math.max(0, roundMoney(Number(remainingOrderValue) || 0));
  const safeRuleOrder = Math.max(1, roundMoney(Number(ruleOrderAmount) || 100));
  const safeRuleComm = Math.max(0, roundMoney(Number(ruleCommission) || 0));

  if (safeRuleComm <= 0 || safeAmount <= 0) {
    return 0;
  }

  const rawDeduct = roundMoney((safeAmount * safeRuleOrder) / safeRuleComm);
  return Math.min(safeRemainingOrder, rawDeduct);
}

/**
 * Aggregates non-cancelled orders + payouts by normalized referral number (all in BDT Taka).
 * All non-cancelled orders are listed with their live status counts (`pending_order_count`,
 * `delivered_order_count`), while ONLY `delivered` orders count toward `gross_order_value`,
 * `remaining_order_value`, and `payable_commission` (excluding delivery charge).
 */
export function calculateReferralLedger(
  orders,
  payouts,
  ruleOrderAmount = 100,
  ruleCommission = 20
) {
  const safeRuleOrder = Math.max(1, roundMoney(Number(ruleOrderAmount) || 100));
  const safeRuleComm = Math.max(0, roundMoney(Number(ruleCommission) || 0));
  const byNumber = new Map();

  function createEmptyEntry(ref) {
    return {
      referral_number: ref,
      order_count: 0,
      pending_order_count: 0,
      delivered_order_count: 0,
      gross_order_value: 0,
      paid_commission: 0,
      deducted_order_value: 0,
      remaining_order_value: 0,
      payable_commission: 0,
      orders: [],
      payouts: [],
    };
  }

  for (const ord of orders || []) {
    if (ord.status === 'cancelled') continue;
    const ref = normalizeReferralNumber(ord.referral_number);
    if (!ref) continue;

    if (!byNumber.has(ref)) {
      byNumber.set(ref, createEmptyEntry(ref));
    }
    const entry = byNumber.get(ref);
    const delivery = Math.max(0, roundMoney(Number(ord.delivery_charge) || 0));
    const total = Math.max(0, roundMoney(Number(ord.total) || 0));
    const productSubtotal =
      Number(ord.subtotal) > 0
        ? roundMoney(Number(ord.subtotal))
        : Math.max(0, roundMoney(total - delivery));
    const isDelivered = ord.status === 'delivered';

    entry.order_count += 1;
    if (isDelivered) {
      entry.delivered_order_count += 1;
      entry.gross_order_value = roundMoney(entry.gross_order_value + productSubtotal);
    } else {
      entry.pending_order_count += 1;
    }

    entry.orders.push({
      id: ord.id,
      order_number: ord.order_number,
      customer_name: ord.customer_name,
      status: ord.status,
      product_value: productSubtotal,
      commission_eligible: isDelivered,
      total,
      created_at: ord.created_at,
    });
  }

  for (const pay of payouts || []) {
    const ref = normalizeReferralNumber(pay.referral_number);
    if (!ref) continue;
    if (!byNumber.has(ref)) {
      byNumber.set(ref, createEmptyEntry(ref));
    }
    const entry = byNumber.get(ref);
    entry.paid_commission = roundMoney(
      entry.paid_commission + Math.max(0, Number(pay.amount) || 0)
    );
    entry.deducted_order_value = roundMoney(
      entry.deducted_order_value + Math.max(0, Number(pay.deducted_order_value) || 0)
    );
    entry.payouts.push(pay);
  }

  const rows = [];
  for (const entry of byNumber.values()) {
    const remainingOrder = Math.max(
      0,
      roundMoney(entry.gross_order_value - entry.deducted_order_value)
    );
    const payableComm =
      safeRuleComm > 0 ? roundMoney((remainingOrder * safeRuleComm) / safeRuleOrder) : 0;

    entry.remaining_order_value = remainingOrder;
    entry.payable_commission = payableComm;
    rows.push(entry);
  }

  rows.sort((a, b) => {
    if (b.payable_commission !== a.payable_commission) {
      return b.payable_commission - a.payable_commission;
    }
    return b.order_count - a.order_count;
  });

  const totals = rows.reduce(
    (acc, r) => ({
      totalReferrers: acc.totalReferrers + 1,
      totalReferralOrders: acc.totalReferralOrders + r.order_count,
      totalPendingOrders: acc.totalPendingOrders + r.pending_order_count,
      totalDeliveredOrders: acc.totalDeliveredOrders + r.delivered_order_count,
      totalRemainingOrderValue: roundMoney(
        acc.totalRemainingOrderValue + r.remaining_order_value
      ),
      totalPayableCommission: roundMoney(
        acc.totalPayableCommission + r.payable_commission
      ),
      totalPaidCommission: roundMoney(acc.totalPaidCommission + r.paid_commission),
    }),
    {
      totalReferrers: 0,
      totalReferralOrders: 0,
      totalPendingOrders: 0,
      totalDeliveredOrders: 0,
      totalRemainingOrderValue: 0,
      totalPayableCommission: 0,
      totalPaidCommission: 0,
    }
  );

  return { rows, totals };
}

/* ===========================
   PRODUCT REVIEWS & RATINGS
   =========================== */

function stripControlChars(input) {
  return String(input || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}

export function formatBanglaRating(rating) {
  const num = Number(rating);
  const safe = Number.isFinite(num) && num > 0 ? Math.min(5, num) : 0;
  return toBanglaDigits(safe.toFixed(1));
}

export function validateReviewPayload(payload) {
  const errors = {};
  const reviewer_name = stripControlChars(payload?.reviewer_name).replace(/\s+/g, ' ').trim();
  const comment = stripControlChars(payload?.comment).trim();
  const rawRating = Number(payload?.rating);
  const rating = Number.isInteger(rawRating) ? rawRating : NaN;

  if (reviewer_name.length < 2) {
    errors.reviewer_name = 'অনুগ্রহ করে আপনার নাম লিখুন (কমপক্ষে ২ অক্ষর)।';
  } else if (reviewer_name.length > 100) {
    errors.reviewer_name = 'নাম সর্বোচ্চ ১০০ অক্ষরের মধ্যে হতে হবে।';
  }

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    errors.rating = 'অনুগ্রহ করে ১ থেকে ৫ স্টারের মধ্যে রেটিং নির্বাচন করুন।';
  }

  if (comment.length < 5) {
    errors.comment = 'অনুগ্রহ করে কমপক্ষে ৫ অক্ষরের একটি রিভিউ লিখুন।';
  } else if (comment.length > 1200) {
    errors.comment = 'রিভিউ সর্বোচ্চ ১২০০ অক্ষরের মধ্যে হতে হবে।';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    clean: {
      reviewer_name,
      rating: Number.isInteger(rating) ? rating : 0,
      comment,
    },
  };
}

export function calculateReviewSummary(reviews) {
  const list = Array.isArray(reviews) ? reviews : [];
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;
  let validCount = 0;

  for (const rev of list) {
    const r = Number(rev?.rating);
    if (!Number.isInteger(r) || r < 1 || r > 5) continue;
    counts[r] += 1;
    sum += r;
    validCount += 1;
  }

  const average = validCount > 0 ? Math.round((sum / validCount) * 10) / 10 : 0;
  const distribution = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: counts[star],
    percent: validCount > 0 ? Math.round((counts[star] / validCount) * 100) : 0,
  }));

  return {
    count: validCount,
    average,
    distribution,
  };
}

/**
 * Groups reviews strictly under products that have at least 1 review.
 * Unreviewed products are never included in the returned groups array.
 */
export function groupReviewsByProduct(reviews, productsById = new Map()) {
  const list = Array.isArray(reviews) ? reviews : [];
  const map = new Map();
  let totalRatingSum = 0;
  let totalReviews = 0;

  for (const rev of list) {
    const productId = Number(rev?.product_id);
    const rating = Number(rev?.rating);
    if (!Number.isInteger(productId) || productId <= 0) continue;
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) continue;

    if (!map.has(productId)) {
      const prod = productsById.get(productId) || null;
      map.set(productId, {
        product_id: productId,
        product_name: String(rev.product_name || prod?.name || `পণ্য #${toBanglaDigits(productId)}`),
        product_sku: String(rev.product_sku || prod?.sku || ''),
        product_image_url: String(rev.product_image_url ?? prod?.image_url ?? ''),
        category_name: String(rev.category_name || prod?.category_name || ''),
        reviews: [],
        ratingSum: 0,
        latestReviewAt: '',
      });
    }

    const group = map.get(productId);
    const createdAt = rev.created_at ? String(rev.created_at) : '';
    group.reviews.push({
      id: Number(rev.id),
      product_id: productId,
      reviewer_name: String(rev.reviewer_name || ''),
      rating,
      comment: String(rev.comment || ''),
      created_at: createdAt,
    });
    group.ratingSum += rating;
    totalRatingSum += rating;
    totalReviews += 1;

    if (
      !group.latestReviewAt ||
      new Date(createdAt || 0).getTime() > new Date(group.latestReviewAt || 0).getTime()
    ) {
      group.latestReviewAt = createdAt;
    }
  }

  const groups = [];
  for (const g of map.values()) {
    if (g.reviews.length === 0) continue;
    g.reviews.sort(
      (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );
    groups.push({
      product_id: g.product_id,
      product_name: g.product_name,
      product_sku: g.product_sku,
      product_image_url: g.product_image_url,
      category_name: g.category_name,
      review_count: g.reviews.length,
      average_rating: Math.round((g.ratingSum / g.reviews.length) * 10) / 10,
      latest_review_at: g.latestReviewAt,
      reviews: g.reviews,
    });
  }

  groups.sort(
    (a, b) =>
      new Date(b.latest_review_at || 0).getTime() - new Date(a.latest_review_at || 0).getTime()
  );

  return {
    groups,
    totals: {
      totalReviews,
      reviewedProductsCount: groups.length,
      overallAverage:
        totalReviews > 0 ? Math.round((totalRatingSum / totalReviews) * 10) / 10 : 0,
    },
  };
}

/* ===========================
   ORDER TRACKING & REFERRAL CHECK
   =========================== */

export const LOW_STOCK_THRESHOLD = 5;

export function normalizeOrderNumber(raw) {
  const ascii = String(raw || '')
    .replace(/[০-৯]/g, (d) => String(BANGLA_DIGITS.indexOf(d)))
    .replace(/^#+/, '')
    .replace(/\s+/g, '')
    .trim()
    .toUpperCase();
  if (/^\d{3,10}$/.test(ascii)) {
    return `PB-${ascii}`;
  }
  return ascii.slice(0, 40);
}

export function validateOrderTrackPayload(payload) {
  const errors = {};
  const phone_digits = normalizePhoneDigits(payload?.customer_phone);

  if (!isValidBangladeshiPhone(phone_digits)) {
    errors.customer_phone = BD_PHONE_ERROR;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    clean: {
      phone_digits,
    },
  };
}

export function validateReferralCheckPayload(payload) {
  const errors = {};
  const referral_number = normalizeReferralNumber(payload?.referral_number);
  if (!isValidBangladeshiPhone(referral_number)) {
    errors.referral_number = BD_PHONE_ERROR;
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
    clean: {
      referral_number,
    },
  };
}

export function maskCustomerName(name) {
  const clean = stripControlChars(name).replace(/\s+/g, ' ').trim();
  if (!clean) return 'গ্রাহক';
  const parts = clean.split(' ');
  const first = parts[0];
  if (first.length <= 2) {
    return `${first.charAt(0)}***`;
  }
  return `${first.slice(0, 2)}***`;
}

/* ===========================
   ADMIN ANALYTICS, ALERTS & CSV
   =========================== */

export function getLowStockProducts(products, threshold = LOW_STOCK_THRESHOLD) {
  const safeThreshold = Math.max(0, Math.floor(Number(threshold) || 0));
  return (Array.isArray(products) ? products : [])
    .filter((p) => p && p.is_active !== false && Math.floor(Number(p.stock) || 0) <= safeThreshold)
    .sort((a, b) => Number(a.stock || 0) - Number(b.stock || 0));
}

function getDateKey(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildSalesChartData(orders, rangeKey = '30d', nowMs = Date.now()) {
  const list = Array.isArray(orders) ? orders : [];
  const validRange = ['7d', '30d', '90d', 'all'].includes(rangeKey) ? rangeKey : '30d';
  const dayMs = 86_400_000;
  const nowDate = new Date(nowMs);
  const todayUtcStart = Date.UTC(
    nowDate.getUTCFullYear(),
    nowDate.getUTCMonth(),
    nowDate.getUTCDate()
  );

  const daysMap = { '7d': 7, '30d': 30, '90d': 90 };
  const rangeDays = daysMap[validRange] || null;
  const cutoffMs = rangeDays ? todayUtcStart - (rangeDays - 1) * dayMs : 0;

  let revenue = 0;
  let orderCount = 0;
  let cancelledCount = 0;
  const activeOrders = [];

  for (const ord of list) {
    const ts = new Date(ord?.created_at || 0).getTime();
    if (!Number.isFinite(ts) || (cutoffMs > 0 && ts < cutoffMs)) continue;
    if (ord.status === 'cancelled') {
      cancelledCount += 1;
      continue;
    }
    const total = Math.max(0, roundMoney(Number(ord.total) || 0));
    revenue = roundMoney(revenue + total);
    orderCount += 1;
    activeOrders.push({ ts, total });
  }

  let series = [];
  if (validRange === '7d') {
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(todayUtcStart - i * dayMs);
      const key = getDateKey(d);
      series.push({
        key,
        label: toBanglaDigits(`${d.getUTCDate()}/${d.getUTCMonth() + 1}`),
        revenue: 0,
        orderCount: 0,
      });
    }
    const idxByKey = new Map(series.map((s, idx) => [s.key, idx]));
    for (const o of activeOrders) {
      const key = getDateKey(new Date(o.ts));
      const idx = idxByKey.get(key);
      if (idx !== undefined) {
        series[idx].revenue = roundMoney(series[idx].revenue + o.total);
        series[idx].orderCount += 1;
      }
    }
  } else if (validRange === '30d') {
    // 6 clean 5-day buckets for readable bars on desktop & mobile
    for (let b = 0; b < 6; b += 1) {
      const startMs = todayUtcStart - (29 - b * 5) * dayMs;
      const endMs = startMs + 5 * dayMs;
      const startD = new Date(startMs);
      const endD = new Date(endMs - dayMs);
      series.push({
        key: `b-${b}`,
        startMs,
        endMs,
        label: toBanglaDigits(
          `${startD.getUTCDate()}/${startD.getUTCMonth() + 1}–${endD.getUTCDate()}/${endD.getUTCMonth() + 1}`
        ),
        revenue: 0,
        orderCount: 0,
      });
    }
    for (const o of activeOrders) {
      const bucket = series.find((b) => o.ts >= b.startMs && o.ts < b.endMs);
      if (bucket) {
        bucket.revenue = roundMoney(bucket.revenue + o.total);
        bucket.orderCount += 1;
      }
    }
  } else if (validRange === '90d') {
    // 6 clean 15-day buckets
    for (let b = 0; b < 6; b += 1) {
      const startMs = todayUtcStart - (89 - b * 15) * dayMs;
      const endMs = startMs + 15 * dayMs;
      const startD = new Date(startMs);
      series.push({
        key: `q-${b}`,
        startMs,
        endMs,
        label: toBanglaDigits(`${startD.getUTCDate()}/${startD.getUTCMonth() + 1}`),
        revenue: 0,
        orderCount: 0,
      });
    }
    for (const o of activeOrders) {
      const bucket = series.find((b) => o.ts >= b.startMs && o.ts < b.endMs);
      if (bucket) {
        bucket.revenue = roundMoney(bucket.revenue + o.total);
        bucket.orderCount += 1;
      }
    }
  } else {
    // All-time grouped by YYYY-MM
    const byMonth = new Map();
    for (const o of activeOrders) {
      const d = new Date(o.ts);
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      if (!byMonth.has(key)) {
        byMonth.set(key, {
          key,
          label: toBanglaDigits(`${d.getUTCMonth() + 1}/${String(d.getUTCFullYear()).slice(2)}`),
          revenue: 0,
          orderCount: 0,
        });
      }
      const entry = byMonth.get(key);
      entry.revenue = roundMoney(entry.revenue + o.total);
      entry.orderCount += 1;
    }
    series = [...byMonth.values()].sort((a, b) => a.key.localeCompare(b.key)).slice(-8);
  }

  const maxRevenue = Math.max(0, ...series.map((s) => s.revenue));
  return {
    range: validRange,
    revenue,
    orderCount,
    cancelledCount,
    avgOrderValue: orderCount > 0 ? roundMoney(revenue / orderCount) : 0,
    maxRevenue,
    series: series.map(({ key, label, revenue: rev, orderCount: cnt }) => ({
      key,
      label,
      revenue: rev,
      orderCount: cnt,
      percent: maxRevenue > 0 ? Math.max(rev > 0 ? 6 : 0, Math.round((rev / maxRevenue) * 100)) : 0,
    })),
  };
}

export function escapeCsvCell(value) {
  let str = String(value ?? '');
  // Neutralize spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildOrdersCsv(orders) {
  const headers = [
    'Order Number',
    'Date',
    'Customer Name',
    'Phone',
    'Address',
    'Status',
    'Referral Number',
    'Subtotal (BDT)',
    'Delivery Charge (BDT)',
    'Total (BDT)',
    'Items',
    'Notes',
  ];
  const lines = [headers.map(escapeCsvCell).join(',')];

  for (const ord of Array.isArray(orders) ? orders : []) {
    const itemSummary = (ord.items || [])
      .map((i) => `${i.product_name} x${i.quantity}`)
      .join(' | ');
    const row = [
      ord.order_number || '',
      ord.created_at ? String(ord.created_at).slice(0, 10) : '',
      ord.customer_name || '',
      ord.customer_phone || '',
      ord.delivery_address || '',
      ORDER_STATUS_LABELS[ord.status] || ord.status || '',
      ord.referral_number || '',
      roundMoney(Number(ord.subtotal) || 0),
      roundMoney(Number(ord.delivery_charge) || 0),
      roundMoney(Number(ord.total) || 0),
      itemSummary,
      ord.order_notes || '',
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

export function buildReferralsCsv(rows) {
  const headers = [
    'Referral Number',
    'Total Orders',
    'Pending Orders',
    'Delivered Orders',
    'Delivered Order Value (BDT)',
    'Deducted Order Value (BDT)',
    'Remaining Order Value (BDT)',
    'Payable Commission (BDT)',
    'Paid Commission (BDT)',
    'Payout History',
  ];
  const lines = [headers.map(escapeCsvCell).join(',')];

  for (const r of Array.isArray(rows) ? rows : []) {
    const payoutSummary = (r.payouts || [])
      .map((p) => `${p.amount} BDT via ${p.payment_method} (${String(p.created_at || '').slice(0, 10)})`)
      .join(' | ');
    const line = [
      r.referral_number || '',
      Number(r.order_count) || 0,
      Number(r.pending_order_count) || 0,
      Number(r.delivered_order_count) || 0,
      roundMoney(Number(r.gross_order_value) || 0),
      roundMoney(Number(r.deducted_order_value) || 0),
      roundMoney(Number(r.remaining_order_value) || 0),
      roundMoney(Number(r.payable_commission) || 0),
      roundMoney(Number(r.paid_commission) || 0),
      payoutSummary,
    ];
    lines.push(line.map(escapeCsvCell).join(','));
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

export const DELIVERY_ZONES = ['inside_dhaka', 'outside_dhaka'];

export const DELIVERY_ZONE_LABELS = {
  inside_dhaka: 'ঢাকার ভিতরে',
  outside_dhaka: 'ঢাকার বাইরে',
};

export function resolveDeliveryCharge(settings, zone = 'inside_dhaka') {
  const normalizedZone =
    String(zone || 'inside_dhaka').trim().toLowerCase() === 'outside_dhaka'
      ? 'outside_dhaka'
      : 'inside_dhaka';

  const insideRaw = settings?.delivery_charge_inside_dhaka;
  const outsideRaw = settings?.delivery_charge_outside_dhaka;
  const fallbackFlat = Math.max(0, roundMoney(Number(settings?.delivery_charge) || 0));

  if (normalizedZone === 'outside_dhaka') {
    if (outsideRaw !== undefined && outsideRaw !== null && Number.isFinite(Number(outsideRaw))) {
      return Math.max(0, roundMoney(Number(outsideRaw)));
    }
    return fallbackFlat;
  }

  if (insideRaw !== undefined && insideRaw !== null && Number.isFinite(Number(insideRaw))) {
    return Math.max(0, roundMoney(Number(insideRaw)));
  }
  return fallbackFlat;
}

export function getDiscountPercent(price, compareAtPrice) {
  const current = Number(price);
  const compare = Number(compareAtPrice);
  if (!Number.isFinite(current) || !Number.isFinite(compare) || compare <= current || compare <= 0) {
    return 0;
  }
  const pct = Math.round(((compare - current) / compare) * 100);
  return pct > 0 && pct < 100 ? pct : 0;
}

export function formatWhatsAppUrl(rawPhone, message = '') {
  const digits = normalizePhoneDigits(rawPhone);
  if (!digits) return '';
  let waNumber = digits;
  if (/^01\d{9}$/.test(digits)) {
    waNumber = `88${digits}`;
  } else if (/^1\d{9}$/.test(digits)) {
    waNumber = `880${digits}`;
  }
  if (waNumber.length < 10 || waNumber.length > 15) return '';
  const text = String(message || '').trim();
  return text
    ? `https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`
    : `https://wa.me/${waNumber}`;
}

export function normalizeCouponCode(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 50);
}

export function normalizeCouponPhone(raw) {
  let digits = normalizePhoneDigits(raw);
  if (digits.length === 13 && digits.startsWith('8801')) {
    digits = digits.slice(2);
  }
  return /^01\d{9}$/.test(digits) ? digits : '';
}

export function parseAllowedPhones(raw) {
  const parts = Array.isArray(raw)
    ? raw.map((item) => String(item || '').trim())
    : String(raw || '')
        .split(/[\s,;]+/)
        .map((item) => item.trim());
  const phones = [];
  const invalid = [];
  const seen = new Set();

  for (const part of parts) {
    if (!part) continue;
    const normalized = normalizeCouponPhone(part);
    if (!normalized) {
      invalid.push(part);
      continue;
    }
    if (!seen.has(normalized)) {
      seen.add(normalized);
      phones.push(normalized);
    }
  }

  if (invalid.length > 0) {
    return {
      ok: false,
      phones,
      invalid,
      error: `সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (অবৈধ: ${invalid.slice(0, 3).join(', ')})।`,
    };
  }
  return { ok: true, phones, invalid: [] };
}

export function validateCouponPayload(payload) {
  const code = normalizeCouponCode(payload?.code);
  const discount_type = payload?.discount_type === 'fixed' ? 'fixed' : 'percent';
  const discount_value = roundMoney(Number(payload?.discount_value));
  const min_order_amount = Math.max(0, roundMoney(Number(payload?.min_order_amount) || 0));
  const rawMaxUses = payload?.max_uses;
  const max_uses =
    rawMaxUses === undefined || rawMaxUses === null || rawMaxUses === ''
      ? null
      : Math.floor(Number(rawMaxUses));
  const rawMaxUsesPerPhone = payload?.max_uses_per_phone;
  const max_uses_per_phone =
    rawMaxUsesPerPhone === undefined || rawMaxUsesPerPhone === null || rawMaxUsesPerPhone === ''
      ? null
      : Math.floor(Number(rawMaxUsesPerPhone));
  const target_scope = payload?.target_scope === 'specific' ? 'specific' : 'all';
  const rawExpires = String(payload?.expires_at || '').trim();
  const expires_at = rawExpires ? rawExpires : null;
  const is_active = payload?.is_active !== false;

  if (code.length < 2 || code.length > 50) {
    return { ok: false, error: 'কুপন কোড কমপক্ষে ২ অক্ষরের ইংরেজি/সংখ্যা হতে হবে।' };
  }
  if (!Number.isFinite(discount_value) || discount_value <= 0) {
    return { ok: false, error: 'সঠিক ছাড়ের পরিমাণ লিখুন।' };
  }
  if (discount_type === 'percent' && discount_value > 90) {
    return { ok: false, error: 'শতাংশ ছাড় সর্বোচ্চ ৯০% হতে পারে।' };
  }
  if (max_uses !== null && (!Number.isInteger(max_uses) || max_uses <= 0)) {
    return { ok: false, error: 'মোট সর্বোচ্চ ব্যবহারের সংখ্যা ১ বা তার বেশি হতে হবে।' };
  }
  if (
    max_uses_per_phone !== null &&
    (!Number.isInteger(max_uses_per_phone) || max_uses_per_phone <= 0)
  ) {
    return { ok: false, error: 'প্রতি নম্বরে সর্বোচ্চ ব্যবহারের সংখ্যা ১ বা তার বেশি হতে হবে।' };
  }

  let allowed_phones = [];
  if (target_scope === 'specific') {
    const parsedPhones = parseAllowedPhones(payload?.allowed_phones);
    if (!parsedPhones.ok) {
      return { ok: false, error: parsedPhones.error };
    }
    if (parsedPhones.phones.length === 0) {
      return { ok: false, error: 'নির্দিষ্ট নম্বরের কুপনের জন্য কমপক্ষে ১টি মোবাইল নম্বর লিখুন।' };
    }
    allowed_phones = parsedPhones.phones.slice(0, 200);
  }

  if (expires_at && Number.isNaN(new Date(expires_at).getTime())) {
    return { ok: false, error: 'মেয়াদ শেষের তারিখটি সঠিক নয়।' };
  }

  return {
    ok: true,
    clean: {
      code,
      discount_type,
      discount_value,
      min_order_amount,
      max_uses,
      max_uses_per_phone,
      target_scope,
      allowed_phones,
      expires_at: expires_at ? new Date(expires_at).toISOString() : null,
      is_active,
    },
  };
}

export function evaluateCoupon(coupon, subtotal, nowMs = Date.now(), options = {}) {
  const requirePhone = Boolean(options?.requirePhone);
  const rawPhone = options?.phone ?? '';
  const normalizedPhone = rawPhone ? normalizeCouponPhone(rawPhone) : '';

  if (requirePhone && !normalizedPhone) {
    return {
      ok: false,
      error: 'কুপন প্রয়োগ করতে প্রথমে সঠিক ১১ ডিজিটের মোবাইল নম্বর লিখুন।',
    };
  }
  if (!coupon) {
    return { ok: false, error: 'এই কুপন কোডটি পাওয়া যায়নি।' };
  }
  if (coupon.is_active === false) {
    return { ok: false, error: 'এই কুপন কোডটি বর্তমানে বন্ধ রয়েছে।' };
  }
  if (coupon.expires_at) {
    const expMs = new Date(coupon.expires_at).getTime();
    if (Number.isFinite(expMs) && expMs < nowMs) {
      return { ok: false, error: 'এই কুপন কোডটির মেয়াদ শেষ হয়ে গেছে।' };
    }
  }
  const targetScope = coupon.target_scope === 'specific' ? 'specific' : 'all';
  if (targetScope === 'specific') {
    const allowedList = Array.isArray(coupon.allowed_phones)
      ? coupon.allowed_phones.map((p) => normalizeCouponPhone(p)).filter(Boolean)
      : [];
    if (!normalizedPhone) {
      return {
        ok: false,
        error: 'এই কুপনটি নির্দিষ্ট মোবাইল নম্বরের জন্য। প্রথমে আপনার মোবাইল নম্বর লিখুন।',
      };
    }
    if (!allowedList.includes(normalizedPhone)) {
      return {
        ok: false,
        error: 'এই কুপন কোডটি আপনার মোবাইল নম্বরের জন্য প্রযোজ্য নয়।',
      };
    }
  }

  const maxUses = coupon.max_uses != null ? Number(coupon.max_uses) : null;
  const usedCount = Math.max(0, Number(coupon.used_count) || 0);
  if (maxUses !== null && Number.isFinite(maxUses) && usedCount >= maxUses) {
    return { ok: false, error: 'এই কুপন কোডটির মোট ব্যবহারের সীমা শেষ হয়ে গেছে।' };
  }

  const maxUsesPerPhone =
    coupon.max_uses_per_phone != null ? Number(coupon.max_uses_per_phone) : null;
  if (
    maxUsesPerPhone !== null &&
    Number.isFinite(maxUsesPerPhone) &&
    maxUsesPerPhone > 0 &&
    options?.phoneUsedCount !== undefined
  ) {
    const phoneUsedCount = Math.max(0, Number(options.phoneUsedCount) || 0);
    if (phoneUsedCount >= maxUsesPerPhone) {
      return {
        ok: false,
        error: `আপনার নম্বর দিয়ে এই কুপনটি সর্বোচ্চ ${toBanglaDigits(maxUsesPerPhone)} বার ব্যবহার করা হয়ে গেছে।`,
      };
    }
  }

  const cleanSubtotal = Math.max(0, roundMoney(Number(subtotal) || 0));
  const minAmount = Math.max(0, roundMoney(Number(coupon.min_order_amount) || 0));
  if (cleanSubtotal < minAmount) {
    return {
      ok: false,
      error: `এই কুপন ব্যবহারের জন্য ন্যূনতম ${formatCurrency(minAmount)} টাকার অর্ডার করতে হবে।`,
    };
  }

  const value = Math.max(0, roundMoney(Number(coupon.discount_value) || 0));
  let discount = 0;
  if (coupon.discount_type === 'fixed') {
    discount = roundMoney(value);
  } else {
    discount = roundMoney((cleanSubtotal * value) / 100);
  }
  discount = Math.min(cleanSubtotal, Math.max(0, discount));

  return {
    ok: true,
    code: coupon.code,
    discount_type: coupon.discount_type,
    discount_value: value,
    discount_amount: discount,
    target_scope: targetScope,
    max_uses_per_phone: maxUsesPerPhone,
  };
}

export const SOCIAL_PLATFORMS = [
  {
    key: 'whatsapp',
    label: 'হোয়াটসঅ্যাপ',
    placeholder: '017XXXXXXXX অথবা https://wa.me/88017...',
    color: '#16a34a',
  },
  {
    key: 'imo',
    label: 'ইমো',
    placeholder: '017XXXXXXXX অথবা https://call.imo.im/...',
    color: '#00a8e8',
  },
  {
    key: 'facebook',
    label: 'ফেসবুক',
    placeholder: 'https://facebook.com/yourpage',
    color: '#1877f2',
  },
  {
    key: 'messenger',
    label: 'মেসেঞ্জার',
    placeholder: 'https://m.me/yourpage',
    color: '#9333ea',
  },
  {
    key: 'instagram',
    label: 'ইনস্টাগ্রাম',
    placeholder: 'https://instagram.com/yourpage',
    color: '#e11d48',
  },
  {
    key: 'youtube',
    label: 'ইউটিউব',
    placeholder: 'https://youtube.com/@yourchannel',
    color: '#dc2626',
  },
  {
    key: 'tiktok',
    label: 'টিকটক',
    placeholder: 'https://tiktok.com/@yourpage',
    color: '#111827',
  },
  {
    key: 'telegram',
    label: 'টেলিগ্রাম',
    placeholder: 'https://t.me/yourchannel',
    color: '#0284c7',
  },
  {
    key: 'phone',
    label: 'ফোন কল',
    placeholder: '017XXXXXXXX অথবা tel:+88017...',
    color: '#7c3aed',
  },
  {
    key: 'email',
    label: 'ইমেইল',
    placeholder: 'info@example.com অথবা mailto:info@example.com',
    color: '#c80a73',
  },
  {
    key: 'website',
    label: 'ওয়েবসাইট / অন্যান্য',
    placeholder: 'https://example.com',
    color: '#52087f',
  },
];

export const SOCIAL_PLATFORM_MAP = Object.fromEntries(
  SOCIAL_PLATFORMS.map((p) => [p.key, p])
);

export function isSafeSocialUrl(url) {
  const raw = String(url || '').trim();
  if (!raw) return false;
  if (/^(mailto:|tel:)/i.test(raw)) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeSocialUrl(platform, rawInput) {
  const key = String(platform || '').trim().toLowerCase();
  const raw = String(rawInput || '').trim();
  if (!raw) return '';

  if (key === 'whatsapp' && !/^https?:\/\//i.test(raw)) {
    return formatWhatsAppUrl(raw);
  }
  if (key === 'imo') {
    if (/^https?:\/\//i.test(raw) || /^tel:/i.test(raw)) {
      return isSafeSocialUrl(raw) ? raw : '';
    }
    if (/^[a-z0-9][a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(raw)) {
      return `https://${raw}`;
    }
    const digits = normalizePhoneDigits(raw);
    if (!digits || digits.length < 7) return '';
    const tel = /^01\d{9}$/.test(digits) ? `+88${digits}` : `+${digits}`;
    return `tel:${tel}`;
  }
  if (key === 'phone') {
    if (/^tel:/i.test(raw)) return raw;
    const digits = normalizePhoneDigits(raw);
    if (!digits || digits.length < 7) return '';
    const tel = /^01\d{9}$/.test(digits) ? `+88${digits}` : `+${digits}`;
    return `tel:${tel}`;
  }
  if (key === 'email') {
    if (/^mailto:/i.test(raw)) return raw;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) return `mailto:${raw}`;
    return '';
  }
  if (isSafeSocialUrl(raw)) return raw;
  if (/^[a-z0-9][a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(raw)) {
    return `https://${raw}`;
  }
  return '';
}

export function validateSocialLinkPayload(payload) {
  const rawPlatform = String(payload?.platform || '').trim().toLowerCase();
  const platformMeta = SOCIAL_PLATFORM_MAP[rawPlatform];
  if (!platformMeta) {
    return { ok: false, error: 'অনুগ্রহ করে একটি সঠিক সোশ্যাল প্ল্যাটফর্ম নির্বাচন করুন।' };
  }
  const label = String(payload?.label || platformMeta.label).trim().slice(0, 80);
  if (!label) {
    return { ok: false, error: 'অনুগ্রহ করে লিংকের নাম লিখুন।' };
  }
  const normalizedUrl = normalizeSocialUrl(rawPlatform, payload?.url);
  if (!normalizedUrl || !isSafeSocialUrl(normalizedUrl)) {
    return {
      ok: false,
      error:
        rawPlatform === 'whatsapp'
          ? 'সঠিক হোয়াটসঅ্যাপ নম্বর বা https://wa.me/... লিংক লিখুন।'
          : rawPlatform === 'imo'
            ? 'সঠিক ইমো নম্বর বা https://call.imo.im/... লিংক লিখুন।'
            : rawPlatform === 'phone'
              ? 'সঠিক মোবাইল নম্বর লিখুন।'
              : rawPlatform === 'email'
                ? 'সঠিক ইমেইল ঠিকানা লিখুন।'
                : 'সঠিক লিংক (https://...) লিখুন।',
    };
  }
  const rawIconUrl = String(payload?.icon_url || '').trim();
  if (rawIconUrl && !isSafeImageUrl(rawIconUrl)) {
    return {
      ok: false,
      error: 'সঠিক আইকন ইমেজ লিংক (https://...) লিখুন অথবা ফাঁকা রাখুন।',
    };
  }
  const sortOrderRaw = Number(payload?.sort_order);
  const sort_order = Number.isFinite(sortOrderRaw) ? Math.max(0, Math.floor(sortOrderRaw)) : 0;
  const is_active = payload?.is_active !== false;

  return {
    ok: true,
    clean: {
      platform: rawPlatform,
      label,
      url: normalizedUrl.slice(0, 600),
      icon_url: rawIconUrl.slice(0, 600),
      sort_order,
      is_active,
    },
  };
}

export function isSafeFlashSaleUrl(url) {
  const raw = String(url || '').trim();
  if (!raw) return true;
  if (raw.startsWith('#')) return true;
  if (raw.startsWith('/') && !raw.startsWith('//') && !raw.includes('\\')) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getFlashSaleTimeLeft(endsAt, nowMs = Date.now()) {
  const raw = String(endsAt || '').trim();
  if (!raw) {
    return { active: false, expired: false, hasTimer: false, days: 0, hours: 0, minutes: 0, seconds: 0, totalMs: 0 };
  }
  const endMs = new Date(raw).getTime();
  if (!Number.isFinite(endMs)) {
    return { active: false, expired: true, hasTimer: false, days: 0, hours: 0, minutes: 0, seconds: 0, totalMs: 0 };
  }
  const diff = endMs - nowMs;
  if (diff <= 0) {
    return { active: false, expired: true, hasTimer: true, days: 0, hours: 0, minutes: 0, seconds: 0, totalMs: 0 };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {
    active: true,
    expired: false,
    hasTimer: true,
    days,
    hours,
    minutes,
    seconds,
    totalMs: diff,
  };
}

export function validateFlashSalePayload(payload) {
  const flash_sale_enabled = Boolean(payload?.flash_sale_enabled);
  const flash_sale_badge = String(payload?.flash_sale_badge ?? '').trim().slice(0, 40);
  const flash_sale_title = String(payload?.flash_sale_title ?? '').trim().slice(0, 140);
  const flash_sale_subtitle = String(payload?.flash_sale_subtitle ?? '').trim().slice(0, 220);
  const flash_sale_cta_label = String(payload?.flash_sale_cta_label ?? '').trim().slice(0, 40);
  const flash_sale_cta_url = String(payload?.flash_sale_cta_url ?? '').trim().slice(0, 300);
  const rawEnds = String(payload?.flash_sale_ends_at ?? '').trim();

  if (flash_sale_enabled && !flash_sale_title) {
    return { ok: false, error: 'ফ্ল্যাশ সেল চালু রাখতে একটি শিরোনাম লিখুন।' };
  }
  if (flash_sale_cta_url && !isSafeFlashSaleUrl(flash_sale_cta_url)) {
    return { ok: false, error: 'সঠিক বাটন লিংক (যেমন #catalog বা https://...) লিখুন।' };
  }

  let flash_sale_ends_at = '';
  if (rawEnds) {
    const parsed = new Date(rawEnds);
    if (Number.isNaN(parsed.getTime())) {
      return { ok: false, error: 'সঠিক শেষ হওয়ার তারিখ ও সময় নির্বাচন করুন।' };
    }
    flash_sale_ends_at = parsed.toISOString();
  }

  return {
    ok: true,
    clean: {
      flash_sale_enabled,
      flash_sale_badge: flash_sale_badge || 'ফ্ল্যাশ সেল',
      flash_sale_title,
      flash_sale_subtitle,
      flash_sale_cta_label,
      flash_sale_cta_url,
      flash_sale_ends_at,
    },
  };
}
