import { getPostgresPool } from './db';
import {
  DEFAULT_SETTINGS,
  SEED_CATEGORIES,
  SEED_SUBCATEGORIES,
  SEED_PRODUCTS,
  SEED_ORDERS,
  SEED_HERO_SLIDES,
} from './seedData';
import {
  ALL_CATEGORIES_DEFAULT_DESCRIPTION,
  ALL_CATEGORIES_DEFAULT_NAME,
  ALL_CATEGORIES_SLUG,
  ORDER_STATUSES,
  LOW_STOCK_THRESHOLD,
  calculateOrderTotals,
  calculateReferralLedger,
  calculateReviewSummary,
  computePayoutDeduction,
  evaluateCoupon,
  filterAndSortProducts,
  generateAutoSku,
  getLowStockProducts,
  getOrderStatusStockAction,
  groupReviewsByProduct,
  BD_PHONE_ERROR,
  hasNonAsciiChars,
  isSafeImageUrl,
  isSafeMarqueeUrl,
  isSystemAllCategory,
  isValidBangladeshiPhone,
  makeCategorySlug,
  makeProductSlug,
  makeSubcategorySlug,
  maskCustomerName,
  normalizeCouponCode,
  normalizeCouponPhone,
  normalizeOrderNumber,
  normalizePhoneDigits,
  normalizeReferralNumber,
  roundMoney,
  slugify,
  sortCategoriesWithAllFirst,
  validateAsciiSlugInput,
  validateCheckoutPriceSync,
  validateCouponPayload,
  validateFlashSalePayload,
  validateOffersGuidePayload,
  validateReviewPayload,
  validateSocialLinkPayload,
} from './commerce';
import {
  maskGitHubToken,
  parseJsdelivrGitHubPath,
  validateGitHubImageConfigPayload,
} from './githubImageCore';
import { deleteImageFromGitHub } from './githubImageServer';
import { getEnvAdminConfig, hashPassword, verifyPassword } from './auth';

function mapSettingsRow(row) {
  if (!row) return { ...DEFAULT_SETTINGS };
  return {
    ...DEFAULT_SETTINGS,
    ...row,
    delivery_charge: roundMoney(Number(row.delivery_charge) || 0),
    whatsapp_number: String(row.whatsapp_number ?? DEFAULT_SETTINGS.whatsapp_number ?? '').trim(),
    logo_url: String(row.logo_url ?? '').trim(),
    favicon_url: String(row.favicon_url ?? '').trim(),
    social_preview_url: String(row.social_preview_url ?? '').trim(),
    privacy_policy: String(row.privacy_policy ?? DEFAULT_SETTINGS.privacy_policy ?? ''),
    flash_sale_enabled: row.flash_sale_enabled !== false,
    flash_sale_badge: String(row.flash_sale_badge ?? DEFAULT_SETTINGS.flash_sale_badge ?? 'ফ্ল্যাশ সেল'),
    flash_sale_title: String(row.flash_sale_title ?? DEFAULT_SETTINGS.flash_sale_title ?? ''),
    flash_sale_subtitle: String(row.flash_sale_subtitle ?? DEFAULT_SETTINGS.flash_sale_subtitle ?? ''),
    flash_sale_cta_label: String(row.flash_sale_cta_label ?? DEFAULT_SETTINGS.flash_sale_cta_label ?? ''),
    flash_sale_cta_url: String(row.flash_sale_cta_url ?? DEFAULT_SETTINGS.flash_sale_cta_url ?? '#catalog'),
    flash_sale_ends_at: String(row.flash_sale_ends_at ?? '').trim(),
    marquee_enabled: row.marquee_enabled !== false,
    marquee_text: String(
      row.marquee_text !== undefined && row.marquee_text !== null
        ? row.marquee_text
        : DEFAULT_SETTINGS.marquee_text
    ),
    marquee_url: String(
      row.marquee_url !== undefined && row.marquee_url !== null
        ? row.marquee_url
        : DEFAULT_SETTINGS.marquee_url
    ).trim(),
    offers_guide_title:
      String(row.offers_guide_title || '').trim() || DEFAULT_SETTINGS.offers_guide_title,
    offers_guide_subtitle: String(
      row.offers_guide_subtitle !== undefined && row.offers_guide_subtitle !== null && String(row.offers_guide_subtitle).trim()
        ? row.offers_guide_subtitle
        : DEFAULT_SETTINGS.offers_guide_subtitle
    ),
    offers_guide_referral_title:
      String(row.offers_guide_referral_title || '').trim() ||
      DEFAULT_SETTINGS.offers_guide_referral_title,
    offers_guide_referral_body:
      String(row.offers_guide_referral_body || '').trim() ||
      DEFAULT_SETTINGS.offers_guide_referral_body,
    offers_guide_coupon_title:
      String(row.offers_guide_coupon_title || '').trim() ||
      DEFAULT_SETTINGS.offers_guide_coupon_title,
    offers_guide_coupon_body:
      String(row.offers_guide_coupon_body || '').trim() ||
      DEFAULT_SETTINGS.offers_guide_coupon_body,
    offers_guide_note:
      row.offers_guide_note !== undefined && row.offers_guide_note !== null && String(row.offers_guide_note).trim()
        ? String(row.offers_guide_note)
        : DEFAULT_SETTINGS.offers_guide_note,
    referral_order_amount: Math.max(
      1,
      roundMoney(Number(row.referral_order_amount) || DEFAULT_SETTINGS.referral_order_amount)
    ),
    referral_commission: Math.max(
      0,
      roundMoney(
        Number.isFinite(Number(row.referral_commission))
          ? Number(row.referral_commission)
          : DEFAULT_SETTINGS.referral_commission
      )
    ),
  };
}

function mapProductRow(row) {
  if (!row) return null;
  const compareRaw = row.compare_at_price;
  const compare_at_price =
    compareRaw !== null && compareRaw !== undefined && compareRaw !== '' && Number.isFinite(Number(compareRaw)) && Number(compareRaw) > 0
      ? roundMoney(Number(compareRaw))
      : null;
  return {
    ...row,
    english_name: String(row.english_name || ''),
    short_description: String(row.short_description || ''),
    description: String(row.description || ''),
    price: roundMoney(Number(row.price) || 0),
    compare_at_price,
    stock: Math.max(0, Math.floor(Number(row.stock) || 0)),
  };
}

export function sanitizePublicProduct(product) {
  if (!product) return null;
  const { english_name: _hiddenEnglishName, ...rest } = product;
  return rest;
}

function mapOrderItemRow(row) {
  return {
    ...row,
    unit_price: roundMoney(Number(row.unit_price) || 0),
    quantity: Math.floor(Number(row.quantity) || 0),
    line_total: roundMoney(Number(row.line_total) || 0),
  };
}

function mapOrderRow(row, items = []) {
  const deliveryCharge = Math.max(0, roundMoney(Number(row.delivery_charge) || 0));
  const discountAmount = Math.max(0, roundMoney(Number(row.discount_amount) || 0));
  const total = Math.max(0, roundMoney(Number(row.total) || 0));
  const rawSubtotal = Number(row.subtotal);
  const subtotal =
    Number.isFinite(rawSubtotal) && rawSubtotal >= 0
      ? roundMoney(rawSubtotal)
      : Math.max(0, roundMoney(total + discountAmount - deliveryCharge));
  return {
    ...row,
    delivery_zone: row.delivery_zone === 'outside_dhaka' ? 'outside_dhaka' : 'inside_dhaka',
    coupon_code: String(row.coupon_code || ''),
    discount_amount: discountAmount,
    courier_note: String(row.courier_note || ''),
    subtotal,
    delivery_charge: deliveryCharge,
    total: total > 0 ? total : Math.max(0, roundMoney(subtotal - discountAmount + deliveryCharge)),
    items,
  };
}

function mapCouponRow(row) {
  if (!row) return null;
  let allowedPhones = [];
  if (Array.isArray(row.allowed_phones)) {
    allowedPhones = row.allowed_phones.map((p) => normalizeCouponPhone(p)).filter(Boolean);
  } else if (typeof row.allowed_phones === 'string' && row.allowed_phones.trim()) {
    try {
      const parsed = JSON.parse(row.allowed_phones);
      if (Array.isArray(parsed)) {
        allowedPhones = parsed.map((p) => normalizeCouponPhone(p)).filter(Boolean);
      }
    } catch {
      allowedPhones = [];
    }
  }
  return {
    id: Number(row.id),
    code: String(row.code || '').toUpperCase(),
    discount_type: row.discount_type === 'fixed' ? 'fixed' : 'percent',
    discount_value: roundMoney(Number(row.discount_value) || 0),
    min_order_amount: Math.max(0, roundMoney(Number(row.min_order_amount) || 0)),
    max_uses: row.max_uses != null ? Math.floor(Number(row.max_uses)) : null,
    max_uses_per_phone:
      row.max_uses_per_phone != null ? Math.floor(Number(row.max_uses_per_phone)) : null,
    target_scope: row.target_scope === 'specific' ? 'specific' : 'all',
    allowed_phones: [...new Set(allowedPhones)],
    used_count: Math.max(0, Math.floor(Number(row.used_count) || 0)),
    expires_at: row.expires_at || null,
    is_active: row.is_active !== false,
    created_at: row.created_at,
  };
}

async function countCouponUsesByPhone(clientOrPool, couponCode, normalizedPhone) {
  if (!couponCode || !normalizedPhone) return 0;
  const { rows } = await clientOrPool.query(
    `SELECT COUNT(*)::int AS cnt
     FROM orders
     WHERE UPPER(COALESCE(coupon_code, '')) = $1
       AND status <> 'cancelled'
       AND RIGHT(regexp_replace(translate(COALESCE(customer_phone, ''), '০১২৩৪৫৬৭৮৯', '0123456789'), '[^0-9]', '', 'g'), 11) = $2`,
    [couponCode, normalizedPhone]
  );
  return Math.max(0, Number(rows[0]?.cnt) || 0);
}

function countCouponUsesByPhoneMemory(store, couponCode, normalizedPhone) {
  if (!couponCode || !normalizedPhone) return 0;
  return (store.orders || []).filter((o) => {
    if (o.status === 'cancelled') return false;
    if (normalizeCouponCode(o.coupon_code) !== couponCode) return false;
    return normalizeCouponPhone(o.customer_phone) === normalizedPhone;
  }).length;
}

function mapPayoutRow(row) {
  return {
    id: Number(row.id),
    referral_number: String(row.referral_number),
    amount: roundMoney(Number(row.amount) || 0),
    deducted_order_value: roundMoney(Number(row.deducted_order_value) || 0),
    payment_method: String(row.payment_method || ''),
    note: String(row.note || ''),
    created_at: row.created_at,
  };
}

const globalStore = globalThis;

function buildInitialMemoryStore() {
  const now = Date.now();
  const seededList = [
    {
      name: ALL_CATEGORIES_DEFAULT_NAME,
      slug: ALL_CATEGORIES_SLUG,
      description: ALL_CATEGORIES_DEFAULT_DESCRIPTION,
      logo_icon: 'Grid',
      logo_url: '',
      display_order: -1,
    },
    ...SEED_CATEGORIES,
  ];
  const categories = seededList.map((c, idx) => ({
    id: idx + 1,
    name: c.name,
    slug: c.slug,
    description: c.description,
    logo_icon: c.logo_icon || 'Package',
    logo_url: c.logo_url || '',
    display_order: c.display_order,
    created_at: new Date(now - (11 - idx) * 86400000).toISOString(),
  }));
  const catBySlug = new Map(categories.map((c) => [c.slug, c]));

  const subcategories = SEED_SUBCATEGORIES.map((s, idx) => ({
    id: idx + 1,
    category_id: catBySlug.get(s.category_slug).id,
    name: s.name,
    slug: s.slug,
    logo_icon: s.logo_icon || 'Tag',
    logo_url: s.logo_url || '',
    created_at: new Date(now - (9 - idx) * 86400000).toISOString(),
  }));
  const subBySlug = new Map(subcategories.map((s) => [s.slug, s]));

  const products = SEED_PRODUCTS.map((p, idx) => ({
    id: idx + 1,
    category_id: catBySlug.get(p.category_slug).id,
    subcategory_id: subBySlug.get(p.subcategory_slug)?.id || null,
    name: p.name,
    english_name: p.english_name || '',
    slug: p.slug,
    sku: p.sku,
    short_description: p.short_description || p.description || '',
    description: p.description,
    price: p.price,
    stock: p.stock,
    image_url: p.image_url,
    is_featured: p.is_featured,
    is_active: p.is_active,
    created_at: new Date(now - (7 - idx) * 86400000).toISOString(),
    updated_at: new Date(now - (7 - idx) * 86400000).toISOString(),
  }));
  const prodBySku = new Map(products.map((p) => [p.sku, p]));

  let nextOrderItemId = 1;
  const orders = SEED_ORDERS.map((o, idx) => {
    const orderId = idx + 1;
    let subtotal = 0;
    const items = o.items
      .map((item) => {
        const p = prodBySku.get(item.sku);
        if (!p) return null;
        const lineTotal = roundMoney(p.price * item.quantity);
        subtotal = roundMoney(subtotal + lineTotal);
        return {
          id: nextOrderItemId++,
          order_id: orderId,
          product_id: p.id,
          product_name: p.name,
          unit_price: p.price,
          quantity: item.quantity,
          line_total: lineTotal,
        };
      })
      .filter(Boolean);

    return {
      id: orderId,
      order_number: o.order_number,
      customer_name: o.customer_name,
      customer_phone: o.customer_phone,
      delivery_address: o.delivery_address,
      order_notes: o.order_notes,
      payment_method: o.payment_method,
      status: o.status,
      referral_number: '',
      subtotal,
      delivery_charge: 0,
      total: subtotal,
      created_at: new Date(now - (3 - idx) * 43200000).toISOString(),
      items,
    };
  });

  return {
    settings: { ...DEFAULT_SETTINGS, id: 1, updated_at: new Date(now).toISOString() },
    admins: [],
    categories,
    subcategories,
    products,
    orders,
    coupons: [],
    referral_payouts: [],
    product_reviews: [],
    social_links: [],
    github_images_config: {
      id: 1,
      github_image_token: '',
      github_image_repo: '',
      github_image_branch: 'main',
      webp_quality: 92,
      max_image_width: 1600,
      updated_at: new Date(now).toISOString(),
    },
    hero_slides: SEED_HERO_SLIDES.map((s, idx) => {
      const matchedProd =
        products.find((p) => p.sku === s.product_sku) || products[0] || null;
      return {
        id: idx + 1,
        image_url: s.image_url,
        product_id: matchedProd ? Number(matchedProd.id) : null,
        product_name: matchedProd ? String(matchedProd.name) : '',
        product_sku: matchedProd ? String(matchedProd.sku) : '',
        display_order: s.display_order ?? idx + 1,
        created_at: new Date(now - (4 - idx) * 3600000).toISOString(),
      };
    }),
    seq: {
      admin: 1,
      category: categories.length + 1,
      subcategory: subcategories.length + 1,
      product: products.length + 1,
      order: orders.length + 1,
      orderItem: nextOrderItemId,
      coupon: 1,
      payout: 1,
      review: 1,
      socialLink: 1,
      heroSlide: SEED_HERO_SLIDES.length + 1,
      orderNum: 1004,
    },
  };
}

function getMemoryStore() {
  if (!globalStore.__PB_MEM_STORE__) {
    globalStore.__PB_MEM_STORE__ = buildInitialMemoryStore();
  }
  return globalStore.__PB_MEM_STORE__;
}

function enrichMemoryProduct(store, product) {
  const cat = store.categories.find((c) => c.id === product.category_id);
  const sub = store.subcategories.find((s) => s.id === product.subcategory_id);
  return {
    ...product,
    category_name: cat ? cat.name : 'অন্যান্য',
    category_slug: cat ? cat.slug : '',
    category_logo_icon: cat ? cat.logo_icon : 'Package',
    subcategory_name: sub ? sub.name : null,
    subcategory_slug: sub ? sub.slug : null,
  };
}

/* ===========================
   SITE SETTINGS REPOSITORY
   =========================== */

export async function getSiteSettings() {
  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query('SELECT * FROM settings WHERE id = 1 LIMIT 1');
    return mapSettingsRow(rows[0]);
  }
  const store = getMemoryStore();
  return mapSettingsRow(store.settings);
}

export async function updateSiteSettings(payload) {
  const cleanStr = (key, max = 240, required = false) => {
    const raw = payload?.[key];
    if (typeof raw !== 'string') return DEFAULT_SETTINGS[key];
    const trimmed = raw.trim().slice(0, max);
    if (required && trimmed.length === 0) return null;
    return trimmed;
  };
  const cleanBool = (key) => {
    if (typeof payload?.[key] === 'boolean') return payload[key];
    return Boolean(DEFAULT_SETTINGS[key]);
  };

  const site_name = cleanStr('site_name', 120, true);
  if (!site_name) {
    return { ok: false, status: 400, error: 'ওয়েবসাইটের নাম দেওয়া আবশ্যক।' };
  }
  const site_title = cleanStr('site_title', 180, true) || site_name;

  const cleanNonNegMoney = (key, fallback) => {
    const raw = payload?.[key];
    if (raw === undefined || raw === null || raw === '') return fallback;
    const n = roundMoney(Number(raw));
    if (!Number.isFinite(n) || n < 0) return fallback;
    return n;
  };
  const cleanSafeUrl = (key) => {
    const raw = typeof payload?.[key] === 'string' ? payload[key].trim() : '';
    if (!raw) return '';
    return isSafeImageUrl(raw) ? raw.slice(0, 600) : null;
  };
  const delivery_charge = cleanNonNegMoney(
    'delivery_charge',
    DEFAULT_SETTINGS.delivery_charge
  );
  const whatsapp_number = cleanStr('whatsapp_number', 40);
  const logo_url = cleanSafeUrl('logo_url');
  const favicon_url = cleanSafeUrl('favicon_url');
  const social_preview_url = cleanSafeUrl('social_preview_url');
  if (logo_url === null) {
    return { ok: false, status: 400, error: 'লোগোর URL সঠিক নয় (https:// বা /images/... ব্যবহার করুন)।' };
  }
  if (favicon_url === null) {
    return { ok: false, status: 400, error: 'ফ্যাভিকনের URL সঠিক নয় (https:// বা /images/... ব্যবহার করুন)।' };
  }
  if (social_preview_url === null) {
    return { ok: false, status: 400, error: 'সোশ্যাল প্রিভিউ ব্যানারের URL সঠিক নয় (https:// বা /images/... ব্যবহার করুন)।' };
  }
  const referral_order_amount = Math.max(
    1,
    cleanNonNegMoney('referral_order_amount', DEFAULT_SETTINGS.referral_order_amount)
  );
  const referral_commission = cleanNonNegMoney(
    'referral_commission',
    DEFAULT_SETTINGS.referral_commission
  );

  const currentSettings = await getSiteSettings();
  const privacy_policy =
    typeof payload?.privacy_policy === 'string'
      ? payload.privacy_policy.trim().slice(0, 20000)
      : currentSettings.privacy_policy || DEFAULT_SETTINGS.privacy_policy;

  const marquee_enabled =
    typeof payload?.marquee_enabled === 'boolean'
      ? payload.marquee_enabled
      : currentSettings.marquee_enabled !== false;
  const marquee_text =
    typeof payload?.marquee_text === 'string'
      ? payload.marquee_text.trim().slice(0, 300)
      : currentSettings.marquee_text || '';
  const rawMarqueeUrl =
    typeof payload?.marquee_url === 'string'
      ? payload.marquee_url.trim().slice(0, 300)
      : currentSettings.marquee_url || '';
  if (!isSafeMarqueeUrl(rawMarqueeUrl)) {
    return {
      ok: false,
      status: 400,
      error: 'মার্কি বারের লিংক সঠিক নয় (https://, /path অথবা #anchor ব্যবহার করুন)।',
    };
  }

  const next = {
    site_name,
    site_title,
    site_description: cleanStr('site_description', 500),
    header_announcement: cleanStr('header_announcement', 200),
    header_cta_label: cleanStr('header_cta_label', 60, true) || 'ব্যাগ',
    nav_home_label: cleanStr('nav_home_label', 40, true) || 'হোম',
    nav_checkout_label: cleanStr('nav_checkout_label', 40, true) || 'চেকআউট',
    nav_track_label: cleanStr('nav_track_label', 40, true) || 'আমার অর্ডার',
    nav_referral_label: cleanStr('nav_referral_label', 40, true) || 'আমার রেফার',
    show_announcement: cleanBool('show_announcement'),
    show_checkout_link: cleanBool('show_checkout_link'),
    show_track_link: cleanBool('show_track_link'),
    show_referral_link: cleanBool('show_referral_link'),
    marquee_enabled,
    marquee_text,
    marquee_url: rawMarqueeUrl,
    footer_copyright: cleanStr('footer_copyright', 200),
    footer_about: cleanStr('footer_about', 400),
    contact_phone: cleanStr('contact_phone', 60),
    contact_address: cleanStr('contact_address', 240),
    delivery_note: cleanStr('delivery_note', 240),
    currency_symbol: cleanStr('currency_symbol', 12, true) || '৳',
    delivery_charge,
    whatsapp_number,
    logo_url,
    favicon_url,
    social_preview_url,
    privacy_policy,
    referral_order_amount,
    referral_commission,
  };

  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      `INSERT INTO settings (
        id, site_name, site_title, site_description, header_announcement,
        header_cta_label, nav_home_label, nav_checkout_label, nav_track_label,
        nav_referral_label, show_announcement, show_checkout_link, show_track_link,
        show_referral_link, marquee_enabled, marquee_text, marquee_url,
        footer_copyright, footer_about, contact_phone, contact_address,
        delivery_note, currency_symbol, delivery_charge,
        whatsapp_number, logo_url, favicon_url, social_preview_url, privacy_policy,
        referral_order_amount, referral_commission, updated_at
      ) VALUES (
        1, $1, $2, $3, $4, $5, $6, $7, $8, $9,
        $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        site_name = EXCLUDED.site_name,
        site_title = EXCLUDED.site_title,
        site_description = EXCLUDED.site_description,
        header_announcement = EXCLUDED.header_announcement,
        header_cta_label = EXCLUDED.header_cta_label,
        nav_home_label = EXCLUDED.nav_home_label,
        nav_checkout_label = EXCLUDED.nav_checkout_label,
        nav_track_label = EXCLUDED.nav_track_label,
        nav_referral_label = EXCLUDED.nav_referral_label,
        show_announcement = EXCLUDED.show_announcement,
        show_checkout_link = EXCLUDED.show_checkout_link,
        show_track_link = EXCLUDED.show_track_link,
        show_referral_link = EXCLUDED.show_referral_link,
        marquee_enabled = EXCLUDED.marquee_enabled,
        marquee_text = EXCLUDED.marquee_text,
        marquee_url = EXCLUDED.marquee_url,
        footer_copyright = EXCLUDED.footer_copyright,
        footer_about = EXCLUDED.footer_about,
        contact_phone = EXCLUDED.contact_phone,
        contact_address = EXCLUDED.contact_address,
        delivery_note = EXCLUDED.delivery_note,
        currency_symbol = EXCLUDED.currency_symbol,
        delivery_charge = EXCLUDED.delivery_charge,
        whatsapp_number = EXCLUDED.whatsapp_number,
        logo_url = EXCLUDED.logo_url,
        favicon_url = EXCLUDED.favicon_url,
        social_preview_url = EXCLUDED.social_preview_url,
        privacy_policy = EXCLUDED.privacy_policy,
        referral_order_amount = EXCLUDED.referral_order_amount,
        referral_commission = EXCLUDED.referral_commission,
        updated_at = NOW()
      RETURNING *`,
      [
        next.site_name,
        next.site_title,
        next.site_description,
        next.header_announcement,
        next.header_cta_label,
        next.nav_home_label,
        next.nav_checkout_label,
        next.nav_track_label,
        next.nav_referral_label,
        next.show_announcement,
        next.show_checkout_link,
        next.show_track_link,
        next.show_referral_link,
        next.marquee_enabled,
        next.marquee_text,
        next.marquee_url,
        next.footer_copyright,
        next.footer_about,
        next.contact_phone,
        next.contact_address,
        next.delivery_note,
        next.currency_symbol,
        next.delivery_charge,
        next.whatsapp_number,
        next.logo_url,
        next.favicon_url,
        next.social_preview_url,
        next.privacy_policy,
        next.referral_order_amount,
        next.referral_commission,
      ]
    );
    const oldCandidates = [
      currentSettings.logo_url !== next.logo_url ? currentSettings.logo_url : '',
      currentSettings.favicon_url !== next.favicon_url ? currentSettings.favicon_url : '',
      currentSettings.social_preview_url !== next.social_preview_url
        ? currentSettings.social_preview_url
        : '',
    ];
    await cleanupUnusedGitHubImages(oldCandidates, { reason: 'settings-updated' });
    return { ok: true, settings: mapSettingsRow(rows[0]) };
  }

  const store = getMemoryStore();
  store.settings = { ...store.settings, ...next, updated_at: new Date().toISOString() };
  const oldCandidates = [
    currentSettings.logo_url !== next.logo_url ? currentSettings.logo_url : '',
    currentSettings.favicon_url !== next.favicon_url ? currentSettings.favicon_url : '',
    currentSettings.social_preview_url !== next.social_preview_url
      ? currentSettings.social_preview_url
      : '',
  ];
  await cleanupUnusedGitHubImages(oldCandidates, { reason: 'settings-updated' });
  return { ok: true, settings: mapSettingsRow(store.settings) };
}

export async function updatePrivacyPolicy(rawContent) {
  const content = String(rawContent ?? '').trim().slice(0, 20000);
  if (!content) {
    return { ok: false, status: 400, error: 'প্রাইভেসি ও পলিসি লেখা খালি রাখা যাবে না।' };
  }
  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      `UPDATE settings SET privacy_policy = $1, updated_at = NOW() WHERE id = 1 RETURNING *`,
      [content]
    );
    if (!rows[0]) {
      return { ok: false, status: 404, error: 'সেটিংস পাওয়া যায়নি।' };
    }
    return { ok: true, privacy_policy: String(rows[0].privacy_policy || ''), settings: mapSettingsRow(rows[0]) };
  }
  const store = getMemoryStore();
  store.settings = {
    ...store.settings,
    privacy_policy: content,
    updated_at: new Date().toISOString(),
  };
  return { ok: true, privacy_policy: content, settings: mapSettingsRow(store.settings) };
}

export async function updateOffersGuideSettings(payload) {
  const checked = validateOffersGuidePayload(payload);
  if (!checked.ok) {
    return { ok: false, status: 400, error: checked.error };
  }
  const c = checked.clean;
  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      `UPDATE settings
       SET offers_guide_title = $1,
           offers_guide_subtitle = $2,
           offers_guide_referral_title = $3,
           offers_guide_referral_body = $4,
           offers_guide_coupon_title = $5,
           offers_guide_coupon_body = $6,
           offers_guide_note = $7,
           updated_at = NOW()
       WHERE id = 1
       RETURNING *`,
      [
        c.offers_guide_title,
        c.offers_guide_subtitle,
        c.offers_guide_referral_title,
        c.offers_guide_referral_body,
        c.offers_guide_coupon_title,
        c.offers_guide_coupon_body,
        c.offers_guide_note,
      ]
    );
    if (!rows[0]) {
      return { ok: false, status: 404, error: 'সেটিংস পাওয়া যায়নি।' };
    }
    return { ok: true, settings: mapSettingsRow(rows[0]) };
  }
  const store = getMemoryStore();
  store.settings = {
    ...store.settings,
    ...c,
    updated_at: new Date().toISOString(),
  };
  return { ok: true, settings: mapSettingsRow(store.settings) };
}

export async function updateFlashSaleSettings(payload) {
  const checked = validateFlashSalePayload(payload);
  if (!checked.ok) {
    return { ok: false, status: 400, error: checked.error };
  }
  const c = checked.clean;
  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      `UPDATE settings
       SET flash_sale_enabled = $1,
           flash_sale_badge = $2,
           flash_sale_title = $3,
           flash_sale_subtitle = $4,
           flash_sale_cta_label = $5,
           flash_sale_cta_url = $6,
           flash_sale_ends_at = $7,
           updated_at = NOW()
       WHERE id = 1
       RETURNING *`,
      [
        c.flash_sale_enabled,
        c.flash_sale_badge,
        c.flash_sale_title,
        c.flash_sale_subtitle,
        c.flash_sale_cta_label,
        c.flash_sale_cta_url,
        c.flash_sale_ends_at,
      ]
    );
    if (!rows[0]) {
      return { ok: false, status: 404, error: 'সেটিংস পাওয়া যায়নি।' };
    }
    return { ok: true, settings: mapSettingsRow(rows[0]) };
  }
  const store = getMemoryStore();
  store.settings = {
    ...store.settings,
    ...c,
    updated_at: new Date().toISOString(),
  };
  return { ok: true, settings: mapSettingsRow(store.settings) };
}

/* ===========================
   ADMIN AUTH REPOSITORY
   =========================== */

export async function getAdminSetupStatus() {
  const envAdmin = getEnvAdminConfig();
  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM admin');
    return {
      hasAdmin: Boolean(envAdmin) || rows[0].count > 0,
      databaseMode: 'postgresql',
    };
  }
  const store = getMemoryStore();
  return {
    hasAdmin: Boolean(envAdmin) || store.admins.length > 0,
    databaseMode: 'local_fallback',
  };
}

export async function bootstrapFirstAdmin({ name, username, password }) {
  const envAdmin = getEnvAdminConfig();
  if (envAdmin) {
    return { ok: false, status: 409, error: 'অ্যাডমিন অ্যাকাউন্ট ইতোমধ্যেই সেট করা আছে।' };
  }

  const cleanName = String(name || '').trim();
  const cleanUsername = String(username || '').trim().toLowerCase();
  if (cleanName.length < 2 || cleanName.length > 120) {
    return { ok: false, status: 400, error: 'অ্যাডমিনের নাম ২ থেকে ১২০ অক্ষরের মধ্যে হতে হবে।' };
  }
  if (!/^[a-z0-9._-]{3,50}$/.test(cleanUsername)) {
    return {
      ok: false,
      status: 400,
      error: 'ইউজারনেম ৩–৫০ অক্ষরের হতে হবে (ইংরেজি অক্ষর, সংখ্যা, ডট বা আন্ডারস্কোর)।',
    };
  }
  if (typeof password !== 'string' || password.length < 6) {
    return { ok: false, status: 400, error: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' };
  }

  const passwordHash = hashPassword(password);
  const pool = await getPostgresPool();

  if (pool) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('LOCK TABLE admin IN EXCLUSIVE MODE');
      const { rows: existing } = await client.query('SELECT COUNT(*)::int AS count FROM admin');
      if (existing[0].count > 0) {
        await client.query('ROLLBACK');
        return { ok: false, status: 409, error: 'অ্যাডমিন অ্যাকাউন্ট ইতোমধ্যেই রয়েছে। লগইন করুন।' };
      }
      const { rows } = await client.query(
        `INSERT INTO admin (name, username, password_hash)
         VALUES ($1, $2, $3)
         RETURNING id, name, username, created_at`,
        [cleanName, cleanUsername, passwordHash]
      );
      await client.query('COMMIT');
      return { ok: true, admin: rows[0] };
    } catch {
      await client.query('ROLLBACK');
      return { ok: false, status: 500, error: 'অ্যাডমিন অ্যাকাউন্ট তৈরি করা যায়নি।' };
    } finally {
      client.release();
    }
  }

  const store = getMemoryStore();
  if (store.admins.length > 0) {
    return { ok: false, status: 409, error: 'অ্যাডমিন অ্যাকাউন্ট ইতোমধ্যেই রয়েছে। লগইন করুন।' };
  }
  const newAdmin = {
    id: store.seq.admin++,
    name: cleanName,
    username: cleanUsername,
    password_hash: passwordHash,
    created_at: new Date().toISOString(),
  };
  store.admins.push(newAdmin);
  return {
    ok: true,
    admin: {
      id: newAdmin.id,
      name: newAdmin.name,
      username: newAdmin.username,
      created_at: newAdmin.created_at,
    },
  };
}

export async function verifyAdminCredentials({ username, password }) {
  const cleanUsername = String(username || '').trim().toLowerCase();
  const rawPassword = String(password || '');
  if (!cleanUsername || !rawPassword) {
    return { ok: false, error: 'ইউজারনেম এবং পাসওয়ার্ড দেওয়া আবশ্যক।' };
  }

  const envAdmin = getEnvAdminConfig();
  if (envAdmin && cleanUsername === envAdmin.username.toLowerCase()) {
    const envHash = hashPassword(envAdmin.password);
    if (verifyPassword(rawPassword, envHash)) {
      return {
        ok: true,
        admin: {
          id: 0,
          name: 'প্রধান অ্যাডমিন',
          username: envAdmin.username,
        },
      };
    }
    return { ok: false, error: 'ইউজারনেম বা পাসওয়ার্ড সঠিক নয়।' };
  }

  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      'SELECT id, name, username, phone, password_hash FROM admin WHERE LOWER(username) = $1 LIMIT 1',
      [cleanUsername]
    );
    const adminRow = rows[0];
    if (!adminRow || !verifyPassword(rawPassword, adminRow.password_hash)) {
      return { ok: false, error: 'ইউজারনেম বা পাসওয়ার্ড সঠিক নয়।' };
    }
    return {
      ok: true,
      admin: {
        id: adminRow.id,
        name: adminRow.name,
        username: adminRow.username,
        phone: adminRow.phone || '',
      },
    };
  }

  const store = getMemoryStore();
  const adminRow = store.admins.find((a) => a.username.toLowerCase() === cleanUsername);
  if (!adminRow || !verifyPassword(rawPassword, adminRow.password_hash)) {
    return { ok: false, error: 'ইউজারনেম বা পাসওয়ার্ড সঠিক নয়।' };
  }
  return {
    ok: true,
    admin: {
      id: adminRow.id,
      name: adminRow.name,
      username: adminRow.username,
      phone: adminRow.phone || '',
    },
  };
}

export async function getAdminProfile(adminId) {
  const numericId = Number(adminId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return null;
  }
  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      'SELECT id, name, username, phone, created_at FROM admin WHERE id = $1 LIMIT 1',
      [numericId]
    );
    return rows[0] || null;
  }
  const store = getMemoryStore();
  const found = store.admins.find((a) => Number(a.id) === numericId);
  if (!found) return null;
  return {
    id: found.id,
    name: found.name,
    username: found.username,
    phone: found.phone || '',
    created_at: found.created_at,
  };
}

export async function updateAdminProfile(adminId, payload) {
  const numericId = Number(adminId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return { ok: false, status: 400, error: 'পরিবেশ ভ্যারিয়েবল অ্যাডমিন প্রোফাইল এখান থেকে পরিবর্তন করা যাবে না।' };
  }

  const cleanName = String(payload?.name || '').trim();
  const cleanPhone = String(payload?.phone || '').trim();
  const currentPassword = String(payload?.current_password || '');
  const newPassword = String(payload?.new_password || '');

  if (cleanName.length < 2 || cleanName.length > 120) {
    return { ok: false, status: 400, error: 'অ্যাডমিনের নাম ২ থেকে ১২০ অক্ষরের মধ্যে হতে হবে।' };
  }
  if (cleanPhone.length > 0 && normalizePhoneDigits(cleanPhone).length < 7) {
    return { ok: false, status: 400, error: 'অনুগ্রহ করে সঠিক মোবাইল নম্বর লিখুন।' };
  }
  if (newPassword.length > 0 && newPassword.length < 6) {
    return { ok: false, status: 400, error: 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' };
  }

  const pool = await getPostgresPool();
  if (pool) {
    const { rows: existingRows } = await pool.query(
      'SELECT id, name, username, phone, password_hash FROM admin WHERE id = $1 LIMIT 1',
      [numericId]
    );
    const current = existingRows[0];
    if (!current) {
      return { ok: false, status: 404, error: 'অ্যাডমিন অ্যাকাউন্ট পাওয়া যায়নি।' };
    }

    let nextPasswordHash = current.password_hash;
    if (newPassword.length > 0) {
      if (!currentPassword || !verifyPassword(currentPassword, current.password_hash)) {
        return { ok: false, status: 400, error: 'বর্তমান পাসওয়ার্ড সঠিক নয়।' };
      }
      nextPasswordHash = hashPassword(newPassword);
    }

    const { rows } = await pool.query(
      `UPDATE admin
       SET name = $1, phone = $2, password_hash = $3
       WHERE id = $4
       RETURNING id, name, username, phone, created_at`,
      [cleanName, cleanPhone, nextPasswordHash, numericId]
    );
    return { ok: true, admin: rows[0] };
  }

  const store = getMemoryStore();
  const current = store.admins.find((a) => Number(a.id) === numericId);
  if (!current) {
    return { ok: false, status: 404, error: 'অ্যাডমিন অ্যাকাউন্ট পাওয়া যায়নি।' };
  }
  if (newPassword.length > 0) {
    if (!currentPassword || !verifyPassword(currentPassword, current.password_hash)) {
      return { ok: false, status: 400, error: 'বর্তমান পাসওয়ার্ড সঠিক নয়।' };
    }
    current.password_hash = hashPassword(newPassword);
  }
  current.name = cleanName;
  current.phone = cleanPhone;
  return {
    ok: true,
    admin: {
      id: current.id,
      name: current.name,
      username: current.username,
      phone: current.phone || '',
      created_at: current.created_at,
    },
  };
}

/* ===========================
   CATEGORIES & SUBCATEGORIES
   =========================== */

async function ensureSystemAllCategoryRow(pool) {
  await pool.query(
    `INSERT INTO categories (name, slug, description, logo_icon, logo_url, display_order)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT DO NOTHING`,
    [
      ALL_CATEGORIES_DEFAULT_NAME,
      ALL_CATEGORIES_SLUG,
      ALL_CATEGORIES_DEFAULT_DESCRIPTION,
      'Grid',
      '',
      -1,
    ]
  );
  const { rows } = await pool.query(
    'SELECT id, name, slug, description, logo_icon, logo_url, display_order, created_at FROM categories WHERE slug = $1 LIMIT 1',
    [ALL_CATEGORIES_SLUG]
  );
  return rows[0] || null;
}

export async function listCategoriesWithSubcategories() {
  const pool = await getPostgresPool();
  if (pool) {
    const [catsRes, subsRes, countsRes] = await Promise.all([
      pool.query(
        'SELECT id, name, slug, description, logo_icon, logo_url, display_order, created_at FROM categories ORDER BY display_order ASC, name ASC'
      ),
      pool.query(
        'SELECT id, category_id, name, slug, logo_icon, logo_url, created_at FROM subcategories ORDER BY name ASC'
      ),
      pool.query(
        `SELECT category_id, subcategory_id, COUNT(*)::int AS product_count
         FROM products
         GROUP BY category_id, subcategory_id`
      ),
    ]);

    const catRows = [...catsRes.rows];
    if (!catRows.some((c) => isSystemAllCategory(c))) {
      const ensured = await ensureSystemAllCategoryRow(pool);
      if (ensured) catRows.unshift(ensured);
    }

    const catCounts = new Map();
    const subCounts = new Map();
    let totalProducts = 0;
    for (const row of countsRes.rows) {
      totalProducts += row.product_count;
      catCounts.set(row.category_id, (catCounts.get(row.category_id) || 0) + row.product_count);
      if (row.subcategory_id) {
        subCounts.set(row.subcategory_id, row.product_count);
      }
    }

    const mapped = catRows.map((cat) => {
      const isSystem = isSystemAllCategory(cat);
      return {
        ...cat,
        is_system: isSystem,
        logo_icon: cat.logo_icon || (isSystem ? 'Grid' : 'Package'),
        logo_url: cat.logo_url || '',
        product_count: isSystem ? totalProducts : catCounts.get(cat.id) || 0,
        subcategories: isSystem
          ? []
          : subsRes.rows
              .filter((sub) => sub.category_id === cat.id)
              .map((sub) => ({
                ...sub,
                logo_icon: sub.logo_icon || 'Tag',
                logo_url: sub.logo_url || '',
                product_count: subCounts.get(sub.id) || 0,
              })),
      };
    });
    return sortCategoriesWithAllFirst(mapped);
  }

  const store = getMemoryStore();
  if (!store.categories.some((c) => isSystemAllCategory(c))) {
    store.categories.unshift({
      id: store.seq.category++,
      name: ALL_CATEGORIES_DEFAULT_NAME,
      slug: ALL_CATEGORIES_SLUG,
      description: ALL_CATEGORIES_DEFAULT_DESCRIPTION,
      logo_icon: 'Grid',
      logo_url: '',
      display_order: -1,
      created_at: new Date().toISOString(),
    });
  }
  const totalProducts = store.products.length;
  const mapped = [...store.categories]
    .sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name))
    .map((cat) => {
      const isSystem = isSystemAllCategory(cat);
      return {
        ...cat,
        is_system: isSystem,
        logo_icon: cat.logo_icon || (isSystem ? 'Grid' : 'Package'),
        logo_url: cat.logo_url || '',
        product_count: isSystem
          ? totalProducts
          : store.products.filter((p) => p.category_id === cat.id).length,
        subcategories: isSystem
          ? []
          : store.subcategories
              .filter((s) => s.category_id === cat.id)
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((sub) => ({
                ...sub,
                logo_icon: sub.logo_icon || 'Tag',
                logo_url: sub.logo_url || '',
                product_count: store.products.filter((p) => p.subcategory_id === sub.id).length,
              })),
      };
    });
  return sortCategoriesWithAllFirst(mapped);
}

export async function getCategoryBySlug(rawSlug) {
  const decoded = decodeURIComponent(String(rawSlug || '')).trim().toLowerCase();
  const categories = await listCategoriesWithSubcategories();
  return (
    categories.find(
      (c) => String(c.slug).toLowerCase() === decoded || String(c.id) === decoded
    ) || null
  );
}

export async function createCategory({
  name,
  slug = '',
  description = '',
  logo_icon = 'Package',
  logo_url = '',
  display_order = 0,
}) {
  const cleanName = String(name || '').trim();
  const cleanDesc = String(description || '').trim();
  const cleanIcon = String(logo_icon || 'Package').trim().slice(0, 60);
  const cleanLogoUrl = String(logo_url || '').trim();
  const orderNum = Number.isFinite(Number(display_order)) ? Number(display_order) : 0;

  if (cleanName.length < 2 || cleanName.length > 100) {
    return { ok: false, status: 400, error: 'ক্যাটাগরির নাম ২ থেকে ১০০ অক্ষরের মধ্যে হতে হবে।' };
  }
  const slugCheck = validateAsciiSlugInput(slug, { maxLength: 120 });
  if (!slugCheck.ok) {
    return { ok: false, status: 400, error: slugCheck.error };
  }
  if (!isSafeImageUrl(cleanLogoUrl)) {
    return { ok: false, status: 400, error: 'সঠিক লোগো ছবির লিংক দিন (https:// অথবা /images/...)।' };
  }

  let finalSlug = slugCheck.slug || makeCategorySlug(cleanName);
  if (String(finalSlug).trim().toLowerCase() === ALL_CATEGORIES_SLUG) {
    return {
      ok: false,
      status: 400,
      error: '“all-categories” স্লাগটি সিস্টেম ক্যাটাগরির জন্য সংরক্ষিত। অন্য স্লাগ ব্যবহার করুন।',
    };
  }

  const pool = await getPostgresPool();
  if (pool) {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const candidateSlug =
        attempt === 0 || !slugCheck.empty
          ? finalSlug
          : `${finalSlug.slice(0, 108)}-${Math.random().toString(36).slice(2, 6)}`;
      try {
        const { rows } = await pool.query(
          `INSERT INTO categories (name, slug, description, logo_icon, logo_url, display_order)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING id, name, slug, description, logo_icon, logo_url, display_order, created_at`,
          [cleanName, candidateSlug, cleanDesc, cleanIcon, cleanLogoUrl, orderNum]
        );
        return { ok: true, category: rows[0] };
      } catch (err) {
        if (err?.code === '23505') {
          if (slugCheck.empty && String(err?.constraint || '').includes('slug') && attempt < 3) {
            continue;
          }
          return {
            ok: false,
            status: 409,
            error: 'এই নামের বা স্লাগের (URL) একটি ক্যাটাগরি ইতোমধ্যেই রয়েছে।',
          };
        }
        return { ok: false, status: 500, error: 'ক্যাটাগরি তৈরি করা যায়নি।' };
      }
    }
    return { ok: false, status: 409, error: 'এই স্লাগ (URL) ইতোমধ্যেই ব্যবহৃত হয়েছে।' };
  }

  const store = getMemoryStore();
  if (store.categories.some((c) => c.name.toLowerCase() === cleanName.toLowerCase())) {
    return { ok: false, status: 409, error: 'এই নামের একটি ক্যাটাগরি ইতোমধ্যেই রয়েছে।' };
  }
  const nextId = store.seq.category;
  if (slugCheck.empty) {
    finalSlug = makeCategorySlug(cleanName, nextId);
    while (store.categories.some((c) => String(c.slug).toLowerCase() === finalSlug)) {
      finalSlug = `${makeCategorySlug(cleanName, nextId)}-${Math.random().toString(36).slice(2, 5)}`;
    }
  } else if (store.categories.some((c) => String(c.slug).toLowerCase() === finalSlug)) {
    return { ok: false, status: 409, error: 'এই স্লাগ (URL) ইতোমধ্যেই ব্যবহৃত হয়েছে।' };
  }

  const cat = {
    id: store.seq.category++,
    name: cleanName,
    slug: finalSlug,
    description: cleanDesc,
    logo_icon: cleanIcon,
    logo_url: cleanLogoUrl,
    display_order: orderNum,
    created_at: new Date().toISOString(),
  };
  store.categories.push(cat);
  return { ok: true, category: cat };
}

export async function updateCategory(
  id,
  { name, slug, description, logo_icon = 'Package', logo_url = '', display_order }
) {
  const catId = Number(id);
  const cleanName = String(name || '').trim();
  const cleanDesc = String(description || '').trim();
  const cleanIcon = String(logo_icon || 'Package').trim().slice(0, 60);
  const cleanLogoUrl = String(logo_url || '').trim();
  const rawSlug = String(slug ?? '').trim();
  const orderNum = Number.isFinite(Number(display_order)) ? Number(display_order) : 0;

  if (!Number.isInteger(catId) || catId <= 0) {
    return { ok: false, status: 400, error: 'অবৈধ ক্যাটাগরি আইডি।' };
  }
  if (cleanName.length < 2 || cleanName.length > 100) {
    return { ok: false, status: 400, error: 'ক্যাটাগরির নাম ২ থেকে ১০০ অক্ষরের মধ্যে হতে হবে।' };
  }
  if (!isSafeImageUrl(cleanLogoUrl)) {
    return { ok: false, status: 400, error: 'সঠিক লোগো ছবির লিংক দিন।' };
  }

  const slugCheck = validateAsciiSlugInput(rawSlug, { maxLength: 120 });

  const pool = await getPostgresPool();
  if (pool) {
    try {
      const existingRes = await pool.query(`SELECT slug, logo_url FROM categories WHERE id = $1 LIMIT 1`, [catId]);
      if (!existingRes.rows[0]) {
        return { ok: false, status: 404, error: 'ক্যাটাগরি পাওয়া যায়নি।' };
      }
      const prevSlug = String(existingRes.rows[0].slug || '').trim();
      const prevLogoUrl = String(existingRes.rows[0].logo_url || '').trim();
      const isSystem = isSystemAllCategory({ slug: prevSlug });
      const keepsLegacySlug =
        Boolean(rawSlug) && hasNonAsciiChars(prevSlug) && rawSlug === prevSlug;

      if (!isSystem && !slugCheck.ok && !keepsLegacySlug) {
        return { ok: false, status: 400, error: slugCheck.error };
      }

      const nextSlug = isSystem
        ? ALL_CATEGORIES_SLUG
        : keepsLegacySlug
          ? prevSlug
          : slugCheck.slug ||
            (prevSlug && !hasNonAsciiChars(prevSlug) && slugify(prevSlug).length >= 2
              ? prevSlug
              : makeCategorySlug(cleanName, catId));
      const nextOrder = isSystem ? -1 : orderNum;

      if (!isSystem && String(nextSlug).trim().toLowerCase() === ALL_CATEGORIES_SLUG) {
        return {
          ok: false,
          status: 400,
          error: '“all-categories” স্লাগটি সিস্টেম ক্যাটাগরির জন্য সংরক্ষিত।',
        };
      }

      const { rows } = await pool.query(
        `UPDATE categories
         SET name = $1, slug = $2, description = $3, logo_icon = $4, logo_url = $5, display_order = $6
         WHERE id = $7
         RETURNING id, name, slug, description, logo_icon, logo_url, display_order, created_at`,
        [cleanName, nextSlug, cleanDesc, cleanIcon, cleanLogoUrl, nextOrder, catId]
      );
      if (!rows[0]) return { ok: false, status: 404, error: 'ক্যাটাগরি পাওয়া যায়নি।' };
      if (prevLogoUrl && prevLogoUrl !== cleanLogoUrl) {
        await cleanupUnusedGitHubImages([prevLogoUrl], { reason: 'category-image-replaced' });
      }
      return { ok: true, category: { ...rows[0], is_system: isSystem } };
    } catch (err) {
      if (err?.code === '23505') {
        return {
          ok: false,
          status: 409,
          error: 'অন্য একটি ক্যাটাগরিতে এই নাম বা স্লাগ (URL) ব্যবহৃত হয়েছে।',
        };
      }
      return { ok: false, status: 500, error: 'ক্যাটাগরি আপডেট করা যায়নি।' };
    }
  }

  const store = getMemoryStore();
  const target = store.categories.find((c) => c.id === catId);
  if (!target) return { ok: false, status: 404, error: 'ক্যাটাগরি পাওয়া যায়নি।' };
  if (
    store.categories.some(
      (c) => c.id !== catId && c.name.toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    return { ok: false, status: 409, error: 'অন্য একটি ক্যাটাগরিতে এই নাম ব্যবহৃত হয়েছে।' };
  }
  const prevSlug = String(target.slug || '').trim();
  const prevLogoUrl = String(target.logo_url || '').trim();
  const isSystem = isSystemAllCategory({ slug: prevSlug });
  const keepsLegacySlug =
    Boolean(rawSlug) && hasNonAsciiChars(prevSlug) && rawSlug === prevSlug;

  if (!isSystem && !slugCheck.ok && !keepsLegacySlug) {
    return { ok: false, status: 400, error: slugCheck.error };
  }

  const nextSlug = isSystem
    ? ALL_CATEGORIES_SLUG
    : keepsLegacySlug
      ? prevSlug
      : slugCheck.slug ||
        (prevSlug && !hasNonAsciiChars(prevSlug) && slugify(prevSlug).length >= 2
          ? prevSlug
          : makeCategorySlug(cleanName, catId));
  if (!isSystem && String(nextSlug).trim().toLowerCase() === ALL_CATEGORIES_SLUG) {
    return {
      ok: false,
      status: 400,
      error: '“all-categories” স্লাগটি সিস্টেম ক্যাটাগরির জন্য সংরক্ষিত।',
    };
  }
  if (store.categories.some((c) => c.id !== catId && String(c.slug).toLowerCase() === nextSlug)) {
    return { ok: false, status: 409, error: 'অন্য একটি ক্যাটাগরিতে এই স্লাগ (URL) ব্যবহৃত হয়েছে।' };
  }
  target.name = cleanName;
  target.slug = nextSlug;
  target.description = cleanDesc;
  target.logo_icon = cleanIcon;
  target.logo_url = cleanLogoUrl;
  target.display_order = isSystem ? -1 : orderNum;
  if (prevLogoUrl && prevLogoUrl !== cleanLogoUrl) {
    await cleanupUnusedGitHubImages([prevLogoUrl], { reason: 'category-image-replaced' });
  }
  return { ok: true, category: { ...target, is_system: isSystem } };
}

export async function deleteCategory(id) {
  const catId = Number(id);
  if (!Number.isInteger(catId) || catId <= 0) {
    return { ok: false, status: 400, error: 'অবৈধ ক্যাটাগরি আইডি।' };
  }

  const pool = await getPostgresPool();
  if (pool) {
    try {
      const catRow = await pool.query('SELECT slug, logo_url FROM categories WHERE id = $1 LIMIT 1', [catId]);
      if (!catRow.rows[0]) return { ok: false, status: 404, error: 'ক্যাটাগরি পাওয়া যায়নি।' };
      if (isSystemAllCategory(catRow.rows[0])) {
        return {
          ok: false,
          status: 400,
          error: '“সকল ক্যাটাগরি” সিস্টেম ক্যাটাগরিটি মুছে ফেলা যাবে না।',
        };
      }
      const subRows = await pool.query('SELECT logo_url FROM subcategories WHERE category_id = $1', [catId]);
      const oldUrls = [
        catRow.rows[0].logo_url,
        ...subRows.rows.map((r) => r.logo_url),
      ];

      const { rowCount } = await pool.query('DELETE FROM categories WHERE id = $1', [catId]);
      if (rowCount === 0) return { ok: false, status: 404, error: 'ক্যাটাগরি পাওয়া যায়নি।' };
      await cleanupUnusedGitHubImages(oldUrls, { reason: 'category-deleted' });
      return { ok: true };
    } catch (err) {
      if (err?.code === '23503') {
        return {
          ok: false,
          status: 409,
          error: 'এই ক্যাটাগরিতে পণ্য রয়েছে। মুছে ফেলার আগে পণ্যগুলো সরান বা পরিবর্তন করুন।',
        };
      }
      return { ok: false, status: 500, error: 'ক্যাটাগরি মুছে ফেলা যায়নি।' };
    }
  }

  const store = getMemoryStore();
  const targetCat = store.categories.find((c) => c.id === catId);
  if (!targetCat) return { ok: false, status: 404, error: 'ক্যাটাগরি পাওয়া যায়নি।' };
  if (isSystemAllCategory(targetCat)) {
    return {
      ok: false,
      status: 400,
      error: '“সকল ক্যাটাগরি” সিস্টেম ক্যাটাগরিটি মুছে ফেলা যাবে না।',
    };
  }
  if (store.products.some((p) => p.category_id === catId)) {
    return {
      ok: false,
      status: 409,
      error: 'এই ক্যাটাগরিতে পণ্য রয়েছে। মুছে ফেলার আগে পণ্যগুলো সরান বা পরিবর্তন করুন।',
    };
  }
  const idx = store.categories.findIndex((c) => c.id === catId);
  if (idx === -1) return { ok: false, status: 404, error: 'ক্যাটাগরি পাওয়া যায়নি।' };
  const oldUrls = [
    store.categories[idx]?.logo_url,
    ...store.subcategories.filter((s) => s.category_id === catId).map((s) => s.logo_url),
  ];
  store.categories.splice(idx, 1);
  store.subcategories = store.subcategories.filter((s) => s.category_id !== catId);
  await cleanupUnusedGitHubImages(oldUrls, { reason: 'category-deleted' });
  return { ok: true };
}

export async function createSubcategory({
  category_id,
  name,
  slug = '',
  logo_icon = 'Tag',
  logo_url = '',
}) {
  const catId = Number(category_id);
  const cleanName = String(name || '').trim();
  const cleanIcon = String(logo_icon || 'Tag').trim().slice(0, 60);
  const cleanLogoUrl = String(logo_url || '').trim();

  if (!Number.isInteger(catId) || catId <= 0) {
    return { ok: false, status: 400, error: 'অনুগ্রহ করে মূল ক্যাটাগরি নির্বাচন করুন।' };
  }
  if (cleanName.length < 2 || cleanName.length > 100) {
    return { ok: false, status: 400, error: 'সাব-ক্যাটাগরির নাম ২ থেকে ১০০ অক্ষরের হতে হবে।' };
  }
  const slugCheck = validateAsciiSlugInput(slug, { maxLength: 120 });
  if (!slugCheck.ok) {
    return { ok: false, status: 400, error: slugCheck.error };
  }
  if (!isSafeImageUrl(cleanLogoUrl)) {
    return { ok: false, status: 400, error: 'সঠিক লোগো ছবির লিংক দিন।' };
  }

  let finalSlug = slugCheck.slug || makeSubcategorySlug(cleanName);

  const pool = await getPostgresPool();
  if (pool) {
    const parentRes = await pool.query('SELECT slug FROM categories WHERE id = $1 LIMIT 1', [catId]);
    if (!parentRes.rows[0]) {
      return { ok: false, status: 404, error: 'মূল ক্যাটাগরি পাওয়া যায়নি।' };
    }
    if (isSystemAllCategory(parentRes.rows[0])) {
      return {
        ok: false,
        status: 400,
        error: '“সকল ক্যাটাগরি” একটি সিস্টেম ক্যাটাগরি; এর অধীনে সাব-ক্যাটাগরি যোগ করা যাবে না।',
      };
    }
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const candidateSlug =
        attempt === 0 || !slugCheck.empty
          ? finalSlug
          : `${finalSlug.slice(0, 108)}-${Math.random().toString(36).slice(2, 6)}`;
      try {
        const { rows } = await pool.query(
          `INSERT INTO subcategories (category_id, name, slug, logo_icon, logo_url)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id, category_id, name, slug, logo_icon, logo_url, created_at`,
          [catId, cleanName, candidateSlug, cleanIcon, cleanLogoUrl]
        );
        return { ok: true, subcategory: rows[0] };
      } catch (err) {
        if (err?.code === '23505') {
          if (slugCheck.empty && attempt < 3) {
            continue;
          }
          return {
            ok: false,
            status: 409,
            error: 'নির্বাচিত ক্যাটাগরিতে এই নামের বা স্লাগের (URL) সাব-ক্যাটাগরি ইতোমধ্যেই রয়েছে।',
          };
        }
        if (err?.code === '23503') {
          return { ok: false, status: 400, error: 'নির্বাচিত মূল ক্যাটাগরি পাওয়া যায়নি।' };
        }
        return { ok: false, status: 500, error: 'সাব-ক্যাটাগরি তৈরি করা যায়নি।' };
      }
    }
    return { ok: false, status: 409, error: 'নির্বাচিত ক্যাটাগরিতে এই স্লাগ ইতোমধ্যেই রয়েছে।' };
  }

  const store = getMemoryStore();
  if (!store.categories.some((c) => c.id === catId)) {
    return { ok: false, status: 400, error: 'নির্বাচিত মূল ক্যাটাগরি পাওয়া যায়নি।' };
  }
  if (
    store.subcategories.some(
      (s) => s.category_id === catId && s.name.toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    return {
      ok: false,
      status: 409,
      error: 'নির্বাচিত ক্যাটাগরিতে এই সাব-ক্যাটাগরি ইতোমধ্যেই রয়েছে।',
    };
  }
  const nextId = store.seq.subcategory;
  if (slugCheck.empty) {
    finalSlug = makeSubcategorySlug(cleanName, nextId);
    while (
      store.subcategories.some(
        (s) => s.category_id === catId && String(s.slug).toLowerCase() === finalSlug
      )
    ) {
      finalSlug = `${makeSubcategorySlug(cleanName, nextId)}-${Math.random().toString(36).slice(2, 5)}`;
    }
  } else if (
    store.subcategories.some(
      (s) => s.category_id === catId && String(s.slug).toLowerCase() === finalSlug
    )
  ) {
    return {
      ok: false,
      status: 409,
      error: 'নির্বাচিত ক্যাটাগরিতে এই স্লাগ (URL) ইতোমধ্যেই রয়েছে।',
    };
  }
  const sub = {
    id: store.seq.subcategory++,
    category_id: catId,
    name: cleanName,
    slug: finalSlug,
    logo_icon: cleanIcon,
    logo_url: cleanLogoUrl,
    created_at: new Date().toISOString(),
  };
  store.subcategories.push(sub);
  return { ok: true, subcategory: sub };
}

export async function updateSubcategory(
  id,
  { name, slug, category_id, logo_icon = 'Tag', logo_url = '' }
) {
  const subId = Number(id);
  const catId = Number(category_id);
  const cleanName = String(name || '').trim();
  const cleanIcon = String(logo_icon || 'Tag').trim().slice(0, 60);
  const cleanLogoUrl = String(logo_url || '').trim();
  const rawSlug = String(slug ?? '').trim();

  if (!Number.isInteger(subId) || subId <= 0) {
    return { ok: false, status: 400, error: 'অবৈধ সাব-ক্যাটাগরি আইডি।' };
  }
  if (!Number.isInteger(catId) || catId <= 0) {
    return { ok: false, status: 400, error: 'অনুগ্রহ করে মূল ক্যাটাগরি নির্বাচন করুন।' };
  }
  if (cleanName.length < 2 || cleanName.length > 100) {
    return { ok: false, status: 400, error: 'সাব-ক্যাটাগরির নাম ২ থেকে ১০০ অক্ষরের হতে হবে।' };
  }
  if (!isSafeImageUrl(cleanLogoUrl)) {
    return { ok: false, status: 400, error: 'সঠিক লোগো ছবির লিংক দিন।' };
  }

  const slugCheck = validateAsciiSlugInput(rawSlug, { maxLength: 120 });

  const pool = await getPostgresPool();
  if (pool) {
    try {
      const existingRes = await pool.query(`SELECT slug, logo_url FROM subcategories WHERE id = $1 LIMIT 1`, [
        subId,
      ]);
      if (!existingRes.rows[0]) {
        return { ok: false, status: 404, error: 'সাব-ক্যাটাগরি পাওয়া যায়নি।' };
      }
      const prevSlug = String(existingRes.rows[0].slug || '').trim();
      const prevLogoUrl = String(existingRes.rows[0].logo_url || '').trim();
      const keepsLegacySlug =
        Boolean(rawSlug) && hasNonAsciiChars(prevSlug) && rawSlug === prevSlug;

      if (!slugCheck.ok && !keepsLegacySlug) {
        return { ok: false, status: 400, error: slugCheck.error };
      }

      const nextSlug = keepsLegacySlug
        ? prevSlug
        : slugCheck.slug ||
          (prevSlug && !hasNonAsciiChars(prevSlug) && slugify(prevSlug).length >= 2
            ? prevSlug
            : makeSubcategorySlug(cleanName, subId));

      const { rows } = await pool.query(
        `UPDATE subcategories
         SET name = $1, slug = $2, category_id = $3, logo_icon = $4, logo_url = $5
         WHERE id = $6
         RETURNING id, category_id, name, slug, logo_icon, logo_url, created_at`,
        [cleanName, nextSlug, catId, cleanIcon, cleanLogoUrl, subId]
      );
      if (!rows[0]) return { ok: false, status: 404, error: 'সাব-ক্যাটাগরি পাওয়া যায়নি।' };
      if (prevLogoUrl && prevLogoUrl !== cleanLogoUrl) {
        await cleanupUnusedGitHubImages([prevLogoUrl], { reason: 'subcategory-image-replaced' });
      }
      return { ok: true, subcategory: rows[0] };
    } catch (err) {
      if (err?.code === '23505') {
        return {
          ok: false,
          status: 409,
          error: 'নির্বাচিত ক্যাটাগরিতে এই স্লাগ (URL) ইতোমধ্যেই রয়েছে।',
        };
      }
      return { ok: false, status: 500, error: 'সাব-ক্যাটাগরি আপডেট করা যায়নি।' };
    }
  }

  const store = getMemoryStore();
  const target = store.subcategories.find((s) => s.id === subId);
  if (!target) return { ok: false, status: 404, error: 'সাব-ক্যাটাগরি পাওয়া যায়নি।' };
  const targetCatId = Number.isInteger(catId) && catId > 0 ? catId : target.category_id;
  const prevSlug = String(target.slug || '').trim();
  const prevLogoUrl = String(target.logo_url || '').trim();
  const keepsLegacySlug =
    Boolean(rawSlug) && hasNonAsciiChars(prevSlug) && rawSlug === prevSlug;

  if (!slugCheck.ok && !keepsLegacySlug) {
    return { ok: false, status: 400, error: slugCheck.error };
  }

  const nextSlug = keepsLegacySlug
    ? prevSlug
    : slugCheck.slug ||
      (prevSlug && !hasNonAsciiChars(prevSlug) && slugify(prevSlug).length >= 2
        ? prevSlug
        : makeSubcategorySlug(cleanName, subId));
  if (
    store.subcategories.some(
      (s) =>
        s.id !== subId &&
        s.category_id === targetCatId &&
        String(s.slug).toLowerCase() === nextSlug
    )
  ) {
    return {
      ok: false,
      status: 409,
      error: 'নির্বাচিত ক্যাটাগরিতে এই স্লাগ (URL) ইতোমধ্যেই রয়েছে।',
    };
  }
  target.name = cleanName;
  target.slug = nextSlug;
  target.category_id = targetCatId;
  target.logo_icon = cleanIcon;
  target.logo_url = cleanLogoUrl;
  if (prevLogoUrl && prevLogoUrl !== cleanLogoUrl) {
    await cleanupUnusedGitHubImages([prevLogoUrl], { reason: 'subcategory-image-replaced' });
  }
  return { ok: true, subcategory: { ...target } };
}

export async function deleteSubcategory(id) {
  const subId = Number(id);
  if (!Number.isInteger(subId) || subId <= 0) {
    return { ok: false, status: 400, error: 'অবৈধ সাব-ক্যাটাগরি আইডি।' };
  }

  const pool = await getPostgresPool();
  if (pool) {
    const existingRes = await pool.query('SELECT logo_url FROM subcategories WHERE id = $1 LIMIT 1', [subId]);
    if (!existingRes.rows[0]) return { ok: false, status: 404, error: 'সাব-ক্যাটাগরি পাওয়া যায়নি।' };
    const oldLogoUrl = existingRes.rows[0].logo_url;
    const { rowCount } = await pool.query('DELETE FROM subcategories WHERE id = $1', [subId]);
    if (rowCount === 0) return { ok: false, status: 404, error: 'সাব-ক্যাটাগরি পাওয়া যায়নি।' };
    await cleanupUnusedGitHubImages([oldLogoUrl], { reason: 'subcategory-deleted' });
    return { ok: true };
  }

  const store = getMemoryStore();
  const idx = store.subcategories.findIndex((s) => s.id === subId);
  if (idx === -1) return { ok: false, status: 404, error: 'সাব-ক্যাটাগরি পাওয়া যায়নি।' };
  const oldLogoUrl = store.subcategories[idx]?.logo_url;
  store.subcategories.splice(idx, 1);
  store.products.forEach((p) => {
    if (p.subcategory_id === subId) p.subcategory_id = null;
  });
  await cleanupUnusedGitHubImages([oldLogoUrl], { reason: 'subcategory-deleted' });
  return { ok: true };
}

/* ===========================
   PRODUCTS REPOSITORY
   =========================== */

export async function listProducts(filters = {}) {
  const { publicOnly = false, ...queryFilters } = filters || {};
  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      `SELECT
         p.id, p.category_id, p.subcategory_id, p.name, p.english_name, p.slug, p.sku,
         p.short_description, p.description, p.price, p.compare_at_price, p.stock, p.image_url,
         p.is_featured, p.is_active, p.created_at, p.updated_at,
         c.name AS category_name, c.slug AS category_slug, c.logo_icon AS category_logo_icon,
         s.name AS subcategory_name, s.slug AS subcategory_slug
       FROM products p
       JOIN categories c ON c.id = p.category_id
       LEFT JOIN subcategories s ON s.id = p.subcategory_id`
    );
    const matched = filterAndSortProducts(rows.map(mapProductRow), queryFilters);
    return publicOnly ? matched.map(sanitizePublicProduct) : matched;
  }

  const store = getMemoryStore();
  const enriched = store.products.map((p) => enrichMemoryProduct(store, p));
  const matched = filterAndSortProducts(enriched, queryFilters);
  return publicOnly ? matched.map(sanitizePublicProduct) : matched;
}

export async function getProductById(idOrSlug, options = {}) {
  const { publicOnly = false } = options || {};
  let rawKey = String(idOrSlug ?? '').trim();
  try {
    rawKey = decodeURIComponent(rawKey).trim();
  } catch {
    // Keep rawKey if malformed URI
  }
  if (!rawKey) return null;

  const isNumericId = /^\d+$/.test(rawKey);
  const prodId = isNumericId ? Number(rawKey) : 0;
  if (isNumericId && (!Number.isInteger(prodId) || prodId <= 0)) {
    return null;
  }

  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      `SELECT
         p.id, p.category_id, p.subcategory_id, p.name, p.english_name, p.slug, p.sku,
         p.short_description, p.description, p.price, p.compare_at_price, p.stock, p.image_url,
         p.is_featured, p.is_active, p.created_at, p.updated_at,
         c.name AS category_name, c.slug AS category_slug, c.logo_icon AS category_logo_icon,
         s.name AS subcategory_name, s.slug AS subcategory_slug
       FROM products p
       JOIN categories c ON c.id = p.category_id
       LEFT JOIN subcategories s ON s.id = p.subcategory_id
       WHERE ${isNumericId ? 'p.id = $1' : 'LOWER(p.slug) = LOWER($1)'}
       LIMIT 1`,
      [isNumericId ? prodId : rawKey]
    );
    if (!rows[0]) return null;
    const mapped = mapProductRow(rows[0]);
    return publicOnly ? sanitizePublicProduct(mapped) : mapped;
  }

  const store = getMemoryStore();
  const lowerKey = rawKey.toLowerCase();
  const found = isNumericId
    ? store.products.find((p) => Number(p.id) === prodId)
    : store.products.find((p) => String(p.slug || '').toLowerCase() === lowerKey);
  if (!found) return null;
  const enriched = enrichMemoryProduct(store, found);
  return publicOnly ? sanitizePublicProduct(enriched) : enriched;
}

function validateProductInput(data, existingProduct = null) {
  const name = String(data?.name || '').trim();
  const english_name = String(data?.english_name || '').trim().slice(0, 200);
  const rawSku = String(data?.sku || '').trim().toUpperCase();
  const skuProvided = Boolean(rawSku);
  const sku = rawSku || String(existingProduct?.sku || '').trim().toUpperCase() || generateAutoSku('PB');
  const short_description = String(data?.short_description || '').trim();
  const description = String(data?.description || '').trim();
  const category_id = Number(data?.category_id);
  const subcategory_id = data?.subcategory_id ? Number(data.subcategory_id) : null;
  const price = roundMoney(Number(data?.price));
  const rawCompare = data?.compare_at_price;
  const compare_at_price =
    rawCompare === undefined || rawCompare === null || rawCompare === ''
      ? null
      : roundMoney(Number(rawCompare));
  const stock = Math.floor(Number(data?.stock));
  const image_url = String(data?.image_url || '').trim();
  const is_featured = Boolean(data?.is_featured);
  const is_active = data?.is_active !== false;

  if (name.length < 2 || name.length > 160) {
    return { ok: false, error: 'পণ্যের নাম ২ থেকে ১৬০ অক্ষরের মধ্যে হতে হবে।' };
  }
  if (skuProvided && (sku.length < 2 || sku.length > 60)) {
    return { ok: false, error: 'পণ্য কোড (SKU) ২ থেকে ৬০ অক্ষরের হতে হবে।' };
  }
  const rawSlug = String(data?.slug ?? '').trim();
  const prevSlug = String(existingProduct?.slug || '').trim();
  const keepsLegacySlug =
    Boolean(existingProduct) &&
    Boolean(rawSlug) &&
    hasNonAsciiChars(prevSlug) &&
    rawSlug === prevSlug;

  const slugCheck = validateAsciiSlugInput(rawSlug, { maxLength: 180 });
  if (!slugCheck.ok && !keepsLegacySlug) {
    return { ok: false, error: slugCheck.error };
  }
  if (!Number.isInteger(category_id) || category_id <= 0) {
    return { ok: false, error: 'অনুগ্রহ করে একটি ক্যাটাগরি নির্বাচন করুন।' };
  }
  if (!Number.isFinite(price) || price < 0) {
    return { ok: false, error: 'সঠিক মূল্য (টাকায়) লিখুন।' };
  }
  if (compare_at_price !== null) {
    if (!Number.isFinite(compare_at_price) || compare_at_price < 0) {
      return { ok: false, error: 'আগের মূল্য সঠিক নয়।' };
    }
    if (compare_at_price > 0 && compare_at_price <= price) {
      return { ok: false, error: 'ডিসকাউন্ট দেখাতে আগের মূল্য বর্তমান মূল্যের চেয়ে বেশি হতে হবে।' };
    }
  }
  if (!Number.isInteger(stock) || stock < 0) {
    return { ok: false, error: 'স্টকের পরিমাণ ০ বা তার বেশি হতে হবে।' };
  }
  if (!isSafeImageUrl(image_url)) {
    return { ok: false, error: 'সঠিক ছবির লিংক দিন (/images/... অথবা https://)।' };
  }

  const finalSlug = keepsLegacySlug
    ? prevSlug
    : slugCheck.empty
    ? existingProduct && prevSlug && !hasNonAsciiChars(prevSlug) && slugify(prevSlug).length >= 2
      ? prevSlug
      : makeProductSlug({ english_name, name, sku })
    : slugCheck.slug;

  return {
    ok: true,
    skuProvided,
    slugProvided: !slugCheck.empty,
    clean: {
      name,
      english_name,
      slug: finalSlug,
      sku,
      short_description,
      description,
      category_id,
      subcategory_id,
      price,
      compare_at_price: compare_at_price && compare_at_price > 0 ? compare_at_price : null,
      stock,
      image_url,
      is_featured,
      is_active,
    },
  };
}

export async function createProduct(data) {
  const checked = validateProductInput(data, null);
  if (!checked.ok) {
    return { ok: false, status: 400, error: checked.error };
  }
  const p = { ...checked.clean };

  const pool = await getPostgresPool();
  if (pool) {
    const catCheck = await pool.query('SELECT slug FROM categories WHERE id = $1 LIMIT 1', [p.category_id]);
    if (catCheck.rows[0] && isSystemAllCategory(catCheck.rows[0])) {
      return {
        ok: false,
        status: 400,
        error: 'অনুগ্রহ করে “সকল ক্যাটাগরি” ছাড়া অন্য একটি ক্যাটাগরি নির্বাচন করুন।',
      };
    }
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        const { rows } = await pool.query(
          `INSERT INTO products (
             category_id, subcategory_id, name, english_name, slug, sku,
             short_description, description,
             price, compare_at_price, stock, image_url, is_featured, is_active
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
           RETURNING id`,
          [
            p.category_id,
            p.subcategory_id,
            p.name,
            p.english_name,
            p.slug,
            p.sku,
            p.short_description,
            p.description,
            p.price,
            p.compare_at_price,
            p.stock,
            p.image_url,
            p.is_featured,
            p.is_active,
          ]
        );
        const created = await getProductById(rows[0].id);
        return { ok: true, product: created };
      } catch (err) {
        if (err?.code === '23505') {
          const detail = String(err?.detail || err?.constraint || '').toLowerCase();
          const isSlugDup = detail.includes('slug');
          const isSkuDup = detail.includes('sku');
          if (!checked.slugProvided && isSlugDup && attempt < 4) {
            p.slug = `${p.slug.slice(0, 165)}-${Math.random().toString(36).slice(2, 6)}`;
            continue;
          }
          if (!checked.skuProvided && (isSkuDup || !isSlugDup) && attempt < 4) {
            p.sku = generateAutoSku('PB');
            if (!checked.slugProvided && !p.english_name) {
              p.slug = makeProductSlug({ english_name: p.english_name, name: p.name, sku: p.sku });
            }
            continue;
          }
          return {
            ok: false,
            status: 409,
            error: isSlugDup
              ? 'এই স্লাগ (URL) অন্য একটি পণ্যে ইতোমধ্যেই ব্যবহৃত হয়েছে।'
              : 'এই পণ্য কোডটি (SKU) ইতোমধ্যেই ব্যবহৃত হয়েছে।',
          };
        }
        if (err?.code === '23503') {
          return { ok: false, status: 400, error: 'অবৈধ ক্যাটাগরি বা সাব-ক্যাটাগরি।' };
        }
        return { ok: false, status: 500, error: 'পণ্য সংরক্ষণ করা যায়নি।' };
      }
    }
    return { ok: false, status: 409, error: 'পণ্য সংরক্ষণ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।' };
  }

  const store = getMemoryStore();
  if (!store.categories.some((c) => c.id === p.category_id)) {
    return { ok: false, status: 400, error: 'নির্বাচিত ক্যাটাগরি পাওয়া যায়নি।' };
  }
  if (
    p.subcategory_id &&
    !store.subcategories.some((s) => s.id === p.subcategory_id && s.category_id === p.category_id)
  ) {
    return { ok: false, status: 400, error: 'নির্বাচিত সাব-ক্যাটাগরি এই ক্যাটাগরির অন্তর্ভুক্ত নয়।' };
  }
  if (checked.skuProvided) {
    if (store.products.some((existing) => existing.sku.toUpperCase() === p.sku)) {
      return { ok: false, status: 409, error: 'এই পণ্য কোডটি (SKU) ইতোমধ্যেই রয়েছে।' };
    }
  } else {
    while (store.products.some((existing) => existing.sku.toUpperCase() === p.sku)) {
      p.sku = generateAutoSku('PB');
    }
  }
  if (checked.slugProvided) {
    if (store.products.some((existing) => String(existing.slug).toLowerCase() === p.slug)) {
      return { ok: false, status: 409, error: 'এই স্লাগ (URL) অন্য একটি পণ্যে ইতোমধ্যেই ব্যবহৃত হয়েছে।' };
    }
  } else {
    while (store.products.some((existing) => String(existing.slug).toLowerCase() === p.slug)) {
      p.slug = `${p.slug.slice(0, 165)}-${Math.random().toString(36).slice(2, 6)}`;
    }
  }

  const nowIso = new Date().toISOString();
  const record = {
    id: store.seq.product++,
    ...p,
    created_at: nowIso,
    updated_at: nowIso,
  };
  store.products.push(record);
  return { ok: true, product: enrichMemoryProduct(store, record) };
}

export async function updateProduct(id, data) {
  const prodId = Number(id);
  if (!Number.isInteger(prodId) || prodId <= 0) {
    return { ok: false, status: 400, error: 'অবৈধ পণ্য আইডি।' };
  }

  const pool = await getPostgresPool();
  if (pool) {
    const existing = await getProductById(prodId);
    if (!existing) return { ok: false, status: 404, error: 'পণ্যটি পাওয়া যায়নি।' };
    const checked = validateProductInput(data, existing);
    if (!checked.ok) {
      return { ok: false, status: 400, error: checked.error };
    }
    const p = checked.clean;

    const catCheck = await pool.query('SELECT slug FROM categories WHERE id = $1 LIMIT 1', [p.category_id]);
    if (catCheck.rows[0] && isSystemAllCategory(catCheck.rows[0])) {
      return {
        ok: false,
        status: 400,
        error: 'অনুগ্রহ করে “সকল ক্যাটাগরি” ছাড়া অন্য একটি ক্যাটাগরি নির্বাচন করুন।',
      };
    }

    try {
      const { rows } = await pool.query(
        `UPDATE products
         SET category_id = $1, subcategory_id = $2, name = $3, english_name = $4, slug = $5, sku = $6,
             short_description = $7, description = $8, price = $9, compare_at_price = $10,
             stock = $11, image_url = $12, is_featured = $13, is_active = $14, updated_at = NOW()
         WHERE id = $15
         RETURNING id`,
        [
          p.category_id,
          p.subcategory_id,
          p.name,
          p.english_name,
          p.slug,
          p.sku,
          p.short_description,
          p.description,
          p.price,
          p.compare_at_price,
          p.stock,
          p.image_url,
          p.is_featured,
          p.is_active,
          prodId,
        ]
      );
      if (!rows[0]) return { ok: false, status: 404, error: 'পণ্যটি পাওয়া যায়নি।' };
      const prevImageUrl = String(existing.image_url || '').trim();
      if (prevImageUrl && prevImageUrl !== String(p.image_url || '').trim()) {
        await cleanupUnusedGitHubImages([prevImageUrl], { reason: 'product-image-replaced' });
      }
      const updated = await getProductById(rows[0].id);
      return { ok: true, product: updated };
    } catch (err) {
      if (err?.code === '23505') {
        const isSlugDup = String(err?.detail || err?.constraint || '').toLowerCase().includes('slug');
        return {
          ok: false,
          status: 409,
          error: isSlugDup
            ? 'অন্য একটি পণ্যে এই স্লাগ (URL) ব্যবহৃত হয়েছে।'
            : 'অন্য একটি পণ্যে এই SKU ব্যবহৃত হয়েছে।',
        };
      }
      return { ok: false, status: 500, error: 'পণ্য আপডেট করা যায়নি।' };
    }
  }

  const store = getMemoryStore();
  const target = store.products.find((item) => item.id === prodId);
  if (!target) return { ok: false, status: 404, error: 'পণ্যটি পাওয়া যায়নি।' };
  const checked = validateProductInput(data, target);
  if (!checked.ok) {
    return { ok: false, status: 400, error: checked.error };
  }
  const p = checked.clean;
  if (store.products.some((item) => item.id !== prodId && item.sku.toUpperCase() === p.sku)) {
    return { ok: false, status: 409, error: 'অন্য একটি পণ্যে এই SKU ব্যবহৃত হয়েছে।' };
  }
  if (store.products.some((item) => item.id !== prodId && String(item.slug).toLowerCase() === p.slug)) {
    return { ok: false, status: 409, error: 'অন্য একটি পণ্যে এই স্লাগ (URL) ব্যবহৃত হয়েছে।' };
  }
  const prevImageUrl = String(target.image_url || '').trim();
  Object.assign(target, p, { updated_at: new Date().toISOString() });
  if (prevImageUrl && prevImageUrl !== String(p.image_url || '').trim()) {
    await cleanupUnusedGitHubImages([prevImageUrl], { reason: 'product-image-replaced' });
  }
  return { ok: true, product: enrichMemoryProduct(store, target) };
}

export async function deleteProduct(id) {
  const prodId = Number(id);
  if (!Number.isInteger(prodId) || prodId <= 0) {
    return { ok: false, status: 400, error: 'অবৈধ পণ্য আইডি।' };
  }

  const pool = await getPostgresPool();
  if (pool) {
    const existingRes = await pool.query('SELECT image_url FROM products WHERE id = $1 LIMIT 1', [prodId]);
    if (!existingRes.rows[0]) return { ok: false, status: 404, error: 'পণ্যটি পাওয়া যায়নি।' };
    const oldImageUrl = existingRes.rows[0].image_url;
    const { rowCount } = await pool.query('DELETE FROM products WHERE id = $1', [prodId]);
    if (rowCount === 0) return { ok: false, status: 404, error: 'পণ্যটি পাওয়া যায়নি।' };
    await cleanupUnusedGitHubImages([oldImageUrl], { reason: 'product-deleted' });
    return { ok: true };
  }

  const store = getMemoryStore();
  const idx = store.products.findIndex((item) => item.id === prodId);
  if (idx === -1) return { ok: false, status: 404, error: 'পণ্যটি পাওয়া যায়নি।' };
  const oldImageUrl = store.products[idx]?.image_url;
  store.products.splice(idx, 1);
  if (Array.isArray(store.product_reviews)) {
    store.product_reviews = store.product_reviews.filter((r) => Number(r.product_id) !== prodId);
  }
  await cleanupUnusedGitHubImages([oldImageUrl], { reason: 'product-deleted' });
  return { ok: true };
}

/* ===========================
   ORDERS REPOSITORY (COD)
   =========================== */

export async function createOrder({
  customer_name,
  customer_phone,
  delivery_address,
  order_notes,
  referral_number = '',
  delivery_zone = 'inside_dhaka',
  coupon_code = '',
  expected_delivery_charge,
  items,
}) {
  const cleanReferral = normalizeReferralNumber(referral_number);
  const cleanCustomerDigits = normalizePhoneDigits(customer_phone);
  if (cleanReferral && cleanCustomerDigits && cleanReferral === cleanCustomerDigits) {
    return {
      ok: false,
      status: 400,
      error:
        'নিজের মোবাইল নম্বর রেফারেল নম্বর হিসেবে ব্যবহার করা যাবে না। অন্য কারো নম্বর দিন অথবা ফাঁকা রাখুন।',
    };
  }
  const normalizedZone = delivery_zone === 'outside_dhaka' ? 'outside_dhaka' : 'inside_dhaka';
  const cleanCouponCode = normalizeCouponCode(coupon_code);
  const settings = await getSiteSettings();
  const deliveryCharge = Math.max(0, roundMoney(Number(settings?.delivery_charge) || 0));

  const pool = await getPostgresPool();
  if (pool) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const requestedIds = [...new Set(items.map((i) => Number(i.product_id ?? i.id)))];
      const { rows: catalogRows } = await client.query(
        `SELECT id, name, price, stock, is_active
         FROM products
         WHERE id = ANY($1::int[])
         FOR UPDATE`,
        [requestedIds]
      );
      const catalogById = new Map(
        catalogRows.map((r) => [Number(r.id), mapProductRow(r)])
      );
      const calc = calculateOrderTotals(items, catalogById);
      if (!calc.ok) {
        await client.query('ROLLBACK');
        return { ok: false, status: 400, error: calc.error };
      }

      const priceSync = validateCheckoutPriceSync(
        items,
        catalogById,
        expected_delivery_charge,
        deliveryCharge
      );
      if (!priceSync.ok) {
        await client.query('ROLLBACK');
        return {
          ok: false,
          status: 409,
          priceChanged: true,
          updatedProducts: [...catalogById.values()].map((p) => ({
            id: Number(p.id),
            name: p.name,
            price: p.price,
            stock: p.stock,
            is_active: p.is_active !== false,
          })),
          updatedDeliveryCharge: deliveryCharge,
          error:
            'সার্ভারে পণ্যের মূল্য বা ডেলিভারি চার্জ হালনাগাদ হয়েছে। নতুন মূল্য দেখে পুনরায় অর্ডার নিশ্চিত করুন।',
        };
      }

      const subtotal = roundMoney(calc.subtotal);
      let appliedCouponCode = '';
      let discountAmount = 0;
      let appliedCouponId = null;

      if (cleanCouponCode) {
        const cleanCouponPhone = normalizeCouponPhone(customer_phone);
        const { rows: couponRows } = await client.query(
          `SELECT * FROM coupons WHERE UPPER(code) = $1 LIMIT 1 FOR UPDATE`,
          [cleanCouponCode]
        );
        const mappedCoupon = couponRows[0] ? mapCouponRow(couponRows[0]) : null;
        const phoneUsedCount =
          mappedCoupon && cleanCouponPhone
            ? await countCouponUsesByPhone(client, mappedCoupon.code, cleanCouponPhone)
            : 0;
        const couponCheck = evaluateCoupon(mappedCoupon, subtotal, Date.now(), {
          phone: cleanCouponPhone,
          phoneUsedCount,
          requirePhone: true,
        });
        if (!couponCheck.ok) {
          await client.query('ROLLBACK');
          return { ok: false, status: 400, error: couponCheck.error };
        }
        appliedCouponCode = couponCheck.code;
        discountAmount = roundMoney(couponCheck.discount_amount);
        appliedCouponId = Number(couponRows[0].id);
      }

      const finalTotal = Math.max(0, roundMoney(subtotal - discountAmount + deliveryCharge));

      await client.query('SELECT pg_advisory_xact_lock(74291042)');
      const { rows: seqRows } = await client.query(
        'SELECT COALESCE(MAX(id), 0)::int AS max_id FROM orders'
      );
      const orderNumber = `PB-${1001 + seqRows[0].max_id}`;

      const { rows: orderRows } = await client.query(
        `INSERT INTO orders (
           order_number, customer_name, customer_phone, delivery_address,
           order_notes, referral_number, payment_method, status,
           subtotal, delivery_zone, delivery_charge, coupon_code, discount_amount, total, courier_note
         )
         VALUES ($1, $2, $3, $4, $5, $6, 'cash_on_delivery', 'pending', $7, $8, $9, $10, $11, $12, '')
         RETURNING id, order_number, customer_name, customer_phone, delivery_address,
                   order_notes, referral_number, payment_method, status,
                   subtotal, delivery_zone, delivery_charge, coupon_code, discount_amount, total, courier_note, created_at`,
        [
          orderNumber,
          customer_name,
          customer_phone,
          delivery_address,
          order_notes || '',
          cleanReferral,
          subtotal,
          normalizedZone,
          deliveryCharge,
          appliedCouponCode,
          discountAmount,
          finalTotal,
        ]
      );
      const createdOrder = orderRows[0];

      if (appliedCouponId) {
        await client.query(
          'UPDATE coupons SET used_count = used_count + 1 WHERE id = $1',
          [appliedCouponId]
        );
      }

      const insertedItems = [];
      for (const li of calc.lineItems) {
        const { rows: itemRows } = await client.query(
          `INSERT INTO order_items (
             order_id, product_id, product_name, unit_price, quantity, line_total
           )
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING id, order_id, product_id, product_name, unit_price, quantity, line_total`,
          [
            createdOrder.id,
            li.product_id,
            li.product_name,
            li.unit_price,
            li.quantity,
            li.line_total,
          ]
        );
        insertedItems.push(mapOrderItemRow(itemRows[0]));
        await client.query(
          'UPDATE products SET stock = stock - $1, updated_at = NOW() WHERE id = $2',
          [li.quantity, li.product_id]
        );
      }

      await client.query('COMMIT');
      return {
        ok: true,
        order: mapOrderRow(createdOrder, insertedItems),
      };
    } catch {
      await client.query('ROLLBACK');
      return { ok: false, status: 500, error: 'অর্ডার জমা দেওয়া যায়নি।' };
    } finally {
      client.release();
    }
  }

  const store = getMemoryStore();
  const catalogById = new Map(store.products.map((p) => [p.id, p]));
  const calc = calculateOrderTotals(items, catalogById);
  if (!calc.ok) {
    return { ok: false, status: 400, error: calc.error };
  }
  const priceSync = validateCheckoutPriceSync(
    items,
    catalogById,
    expected_delivery_charge,
    deliveryCharge
  );
  if (!priceSync.ok) {
    return {
      ok: false,
      status: 409,
      priceChanged: true,
      updatedProducts: store.products.map((p) => ({
        id: Number(p.id),
        name: p.name,
        price: p.price,
        stock: p.stock,
        is_active: p.is_active !== false,
      })),
      updatedDeliveryCharge: deliveryCharge,
      error:
        'সার্ভারে পণ্যের মূল্য বা ডেলিভারি চার্জ হালনাগাদ হয়েছে। নতুন মূল্য দেখে পুনরায় অর্ডার নিশ্চিত করুন।',
    };
  }

  const subtotal = roundMoney(calc.subtotal);
  let appliedCouponCode = '';
  let discountAmount = 0;
  let memCoupon = null;
  if (cleanCouponCode) {
    const cleanCouponPhone = normalizeCouponPhone(customer_phone);
    memCoupon = (store.coupons || []).find((c) => c.code === cleanCouponCode) || null;
    const phoneUsedCount =
      memCoupon && cleanCouponPhone
        ? countCouponUsesByPhoneMemory(store, memCoupon.code, cleanCouponPhone)
        : 0;
    const couponCheck = evaluateCoupon(memCoupon, subtotal, Date.now(), {
      phone: cleanCouponPhone,
      phoneUsedCount,
      requirePhone: true,
    });
    if (!couponCheck.ok) {
      return { ok: false, status: 400, error: couponCheck.error };
    }
    appliedCouponCode = couponCheck.code;
    discountAmount = roundMoney(couponCheck.discount_amount);
  }

  const orderId = store.seq.order++;
  const orderNumber = `PB-${store.seq.orderNum++}`;
  const orderItems = calc.lineItems.map((li) => ({
    id: store.seq.orderItem++,
    order_id: orderId,
    ...li,
  }));

  for (const li of calc.lineItems) {
    const product = catalogById.get(li.product_id);
    if (product) {
      product.stock = Math.max(0, product.stock - li.quantity);
    }
  }
  if (memCoupon) {
    memCoupon.used_count = (memCoupon.used_count || 0) + 1;
  }

  const finalTotal = Math.max(0, roundMoney(subtotal - discountAmount + deliveryCharge));
  const order = {
    id: orderId,
    order_number: orderNumber,
    customer_name,
    customer_phone,
    delivery_address,
    order_notes: order_notes || '',
    referral_number: cleanReferral,
    payment_method: 'cash_on_delivery',
    status: 'pending',
    subtotal,
    delivery_zone: normalizedZone,
    delivery_charge: deliveryCharge,
    coupon_code: appliedCouponCode,
    discount_amount: discountAmount,
    total: finalTotal,
    courier_note: '',
    created_at: new Date().toISOString(),
    items: orderItems,
  };
  store.orders.unshift(order);
  return { ok: true, order };
}

export async function listOrders() {
  const pool = await getPostgresPool();
  if (pool) {
    const [ordersRes, itemsRes] = await Promise.all([
      pool.query(
        `SELECT id, order_number, customer_name, customer_phone, delivery_address,
                order_notes, referral_number, payment_method, status,
                subtotal, delivery_zone, delivery_charge, coupon_code, discount_amount, total, courier_note, created_at
         FROM orders
         ORDER BY created_at DESC, id DESC`
      ),
      pool.query(
        `SELECT id, order_id, product_id, product_name, unit_price, quantity, line_total
         FROM order_items
         ORDER BY id ASC`
      ),
    ]);

    const itemsByOrder = new Map();
    for (const item of itemsRes.rows) {
      const mapped = mapOrderItemRow(item);
      if (!itemsByOrder.has(mapped.order_id)) {
        itemsByOrder.set(mapped.order_id, []);
      }
      itemsByOrder.get(mapped.order_id).push(mapped);
    }

    return ordersRes.rows.map((order) =>
      mapOrderRow(order, itemsByOrder.get(order.id) || [])
    );
  }

  const store = getMemoryStore();
  return [...store.orders].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export async function updateOrderStatus(id, status, courierNote) {
  const orderId = Number(id);
  const cleanStatus = status !== undefined && status !== '' ? String(status).trim().toLowerCase() : null;
  const hasNote = courierNote !== undefined;
  const cleanNote = hasNote ? String(courierNote || '').trim().slice(0, 400) : null;

  if (!Number.isInteger(orderId) || orderId <= 0) {
    return { ok: false, status: 400, error: 'অবৈধ অর্ডার আইডি।' };
  }
  if (cleanStatus !== null && !ORDER_STATUSES.includes(cleanStatus)) {
    return { ok: false, status: 400, error: 'অবৈধ অর্ডার স্ট্যাটাস।' };
  }
  if (cleanStatus === null && !hasNote) {
    return { ok: false, status: 400, error: 'আপডেট করার মতো কোনো তথ্য পাওয়া যায়নি।' };
  }

  const pool = await getPostgresPool();
  if (pool) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows: existingRows } = await client.query(
        `SELECT id, order_number, status, coupon_code
         FROM orders
         WHERE id = $1
         LIMIT 1
         FOR UPDATE`,
        [orderId]
      );
      const existing = existingRows[0];
      if (!existing) {
        await client.query('ROLLBACK');
        return { ok: false, status: 404, error: 'অর্ডার পাওয়া যায়নি।' };
      }

      const stockAction =
        cleanStatus !== null ? getOrderStatusStockAction(existing.status, cleanStatus) : 'none';

      if (stockAction !== 'none') {
        const { rows: itemRows } = await client.query(
          `SELECT product_id, product_name, quantity
           FROM order_items
           WHERE order_id = $1 AND product_id IS NOT NULL`,
          [orderId]
        );

        const qtyByProduct = new Map();
        const nameByProduct = new Map();
        for (const item of itemRows) {
          const pid = Number(item.product_id);
          const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
          if (!Number.isInteger(pid) || pid <= 0 || qty <= 0) continue;
          qtyByProduct.set(pid, (qtyByProduct.get(pid) || 0) + qty);
          if (item.product_name) nameByProduct.set(pid, String(item.product_name));
        }

        if (qtyByProduct.size > 0) {
          const productIds = [...qtyByProduct.keys()];
          const { rows: prodRows } = await client.query(
            `SELECT id, name, stock FROM products WHERE id = ANY($1::int[]) FOR UPDATE`,
            [productIds]
          );
          const prodById = new Map(prodRows.map((p) => [Number(p.id), p]));

          if (stockAction === 'deduct') {
            for (const [pid, qty] of qtyByProduct.entries()) {
              const prod = prodById.get(pid);
              if (!prod) continue;
              if (Number(prod.stock) < qty) {
                await client.query('ROLLBACK');
                return {
                  ok: false,
                  status: 400,
                  error: `"${prod.name || nameByProduct.get(pid) || 'পণ্য'}" পুনরায় চালু করতে পর্যাপ্ত স্টক নেই (বর্তমান স্টক: ${prod.stock})।`,
                };
              }
            }
          }

          for (const [pid, qty] of qtyByProduct.entries()) {
            if (!prodById.has(pid)) continue;
            if (stockAction === 'restore') {
              await client.query(
                `UPDATE products SET stock = stock + $1, updated_at = NOW() WHERE id = $2`,
                [qty, pid]
              );
            } else {
              await client.query(
                `UPDATE products SET stock = GREATEST(0, stock - $1), updated_at = NOW() WHERE id = $2`,
                [qty, pid]
              );
            }
          }
        }

        const couponCode = normalizeCouponCode(existing.coupon_code);
        if (couponCode) {
          if (stockAction === 'restore') {
            await client.query(
              `UPDATE coupons SET used_count = GREATEST(0, used_count - 1) WHERE UPPER(code) = $1`,
              [couponCode]
            );
          } else {
            await client.query(
              `UPDATE coupons SET used_count = used_count + 1 WHERE UPPER(code) = $1`,
              [couponCode]
            );
          }
        }
      }

      const sets = [];
      const params = [];
      if (cleanStatus !== null) {
        params.push(cleanStatus);
        sets.push(`status = $${params.length}`);
      }
      if (hasNote) {
        params.push(cleanNote);
        sets.push(`courier_note = $${params.length}`);
      }
      params.push(orderId);
      const { rows } = await client.query(
        `UPDATE orders
         SET ${sets.join(', ')}
         WHERE id = $${params.length}
         RETURNING id, order_number, customer_name, customer_phone, delivery_address,
                   order_notes, referral_number, payment_method, status,
                   subtotal, delivery_zone, delivery_charge, coupon_code, discount_amount, total, courier_note, created_at`,
        params
      );
      await client.query('COMMIT');
      return { ok: true, order: mapOrderRow(rows[0]) };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  const store = getMemoryStore();
  const order = store.orders.find((o) => o.id === orderId);
  if (!order) return { ok: false, status: 404, error: 'অর্ডার পাওয়া যায়নি।' };
  const stockAction =
    cleanStatus !== null ? getOrderStatusStockAction(order.status, cleanStatus) : 'none';
  if (stockAction !== 'none') {
    const qtyByProduct = new Map();
    for (const item of order.items || []) {
      const pid = Number(item.product_id);
      const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
      if (!Number.isInteger(pid) || pid <= 0 || qty <= 0) continue;
      qtyByProduct.set(pid, (qtyByProduct.get(pid) || 0) + qty);
    }
    if (stockAction === 'deduct') {
      for (const [pid, qty] of qtyByProduct.entries()) {
        const prod = store.products.find((p) => Number(p.id) === pid);
        if (prod && Number(prod.stock) < qty) {
          return {
            ok: false,
            status: 400,
            error: `"${prod.name}" পুনরায় চালু করতে পর্যাপ্ত স্টক নেই (বর্তমান স্টক: ${prod.stock})।`,
          };
        }
      }
    }
    for (const [pid, qty] of qtyByProduct.entries()) {
      const prod = store.products.find((p) => Number(p.id) === pid);
      if (!prod) continue;
      prod.stock =
        stockAction === 'restore'
          ? Math.max(0, Number(prod.stock) + qty)
          : Math.max(0, Number(prod.stock) - qty);
    }
    const couponCode = normalizeCouponCode(order.coupon_code);
    if (couponCode) {
      const memCoupon = (store.coupons || []).find((c) => c.code === couponCode);
      if (memCoupon) {
        memCoupon.used_count =
          stockAction === 'restore'
            ? Math.max(0, (memCoupon.used_count || 0) - 1)
            : (memCoupon.used_count || 0) + 1;
      }
    }
  }
  if (cleanStatus !== null) order.status = cleanStatus;
  if (hasNote) order.courier_note = cleanNote;
  return { ok: true, order: { ...order } };
}

export async function bulkUpdateOrders(ids, status, courierNote) {
  const cleanIds = [
    ...new Set(
      (Array.isArray(ids) ? ids : [])
        .map((v) => Number(v))
        .filter((n) => Number.isInteger(n) && n > 0)
    ),
  ];
  const cleanStatus =
    status !== undefined && status !== '' ? String(status).trim().toLowerCase() : null;
  const hasNote = courierNote !== undefined && String(courierNote || '').trim().length > 0;
  const cleanNote = hasNote ? String(courierNote).trim().slice(0, 400) : null;

  if (cleanIds.length === 0) {
    return { ok: false, status: 400, error: 'কমপক্ষে একটি অর্ডার নির্বাচন করুন।' };
  }
  if (cleanStatus !== null && !ORDER_STATUSES.includes(cleanStatus)) {
    return { ok: false, status: 400, error: 'অবৈধ অর্ডার স্ট্যাটাস।' };
  }
  if (cleanStatus === null && !hasNote) {
    return { ok: false, status: 400, error: 'স্ট্যাটাস অথবা কুরিয়ার নোট প্রদান করুন।' };
  }

  const pool = await getPostgresPool();
  if (pool) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows: existingRows } = await client.query(
        `SELECT id, order_number, status, coupon_code
         FROM orders
         WHERE id = ANY($1::int[])
         FOR UPDATE`,
        [cleanIds]
      );

      if (cleanStatus !== null && existingRows.length > 0) {
        const restoreOrderIds = [];
        const deductOrderIds = [];
        const couponDelta = new Map();

        for (const ord of existingRows) {
          const action = getOrderStatusStockAction(ord.status, cleanStatus);
          if (action === 'restore') {
            restoreOrderIds.push(Number(ord.id));
            const cc = normalizeCouponCode(ord.coupon_code);
            if (cc) couponDelta.set(cc, (couponDelta.get(cc) || 0) - 1);
          } else if (action === 'deduct') {
            deductOrderIds.push(Number(ord.id));
            const cc = normalizeCouponCode(ord.coupon_code);
            if (cc) couponDelta.set(cc, (couponDelta.get(cc) || 0) + 1);
          }
        }

        const affectedOrderIds = [...restoreOrderIds, ...deductOrderIds];
        if (affectedOrderIds.length > 0) {
          const { rows: itemRows } = await client.query(
            `SELECT order_id, product_id, product_name, quantity
             FROM order_items
             WHERE order_id = ANY($1::int[]) AND product_id IS NOT NULL`,
            [affectedOrderIds]
          );
          const restoreSet = new Set(restoreOrderIds);
          const netStockDelta = new Map();
          const nameByProduct = new Map();
          for (const item of itemRows) {
            const oid = Number(item.order_id);
            const pid = Number(item.product_id);
            const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
            if (!Number.isInteger(pid) || pid <= 0 || qty <= 0) continue;
            const signed = restoreSet.has(oid) ? qty : -qty;
            netStockDelta.set(pid, (netStockDelta.get(pid) || 0) + signed);
            if (item.product_name) nameByProduct.set(pid, String(item.product_name));
          }

          if (netStockDelta.size > 0) {
            const productIds = [...netStockDelta.keys()];
            const { rows: prodRows } = await client.query(
              `SELECT id, name, stock FROM products WHERE id = ANY($1::int[]) FOR UPDATE`,
              [productIds]
            );
            const prodById = new Map(prodRows.map((p) => [Number(p.id), p]));

            for (const [pid, delta] of netStockDelta.entries()) {
              const prod = prodById.get(pid);
              if (!prod || delta >= 0) continue;
              if (Number(prod.stock) + delta < 0) {
                await client.query('ROLLBACK');
                return {
                  ok: false,
                  status: 400,
                  error: `"${prod.name || nameByProduct.get(pid) || 'পণ্য'}" পুনরায় চালু করতে পর্যাপ্ত স্টক নেই (বর্তমান স্টক: ${prod.stock})।`,
                };
              }
            }

            for (const [pid, delta] of netStockDelta.entries()) {
              if (!prodById.has(pid) || delta === 0) continue;
              await client.query(
                `UPDATE products SET stock = GREATEST(0, stock + $1), updated_at = NOW() WHERE id = $2`,
                [delta, pid]
              );
            }
          }
        }

        for (const [cc, delta] of couponDelta.entries()) {
          if (delta === 0) continue;
          await client.query(
            `UPDATE coupons SET used_count = GREATEST(0, used_count + $1) WHERE UPPER(code) = $2`,
            [delta, cc]
          );
        }
      }

      const sets = [];
      const params = [];
      if (cleanStatus !== null) {
        params.push(cleanStatus);
        sets.push(`status = $${params.length}`);
      }
      if (hasNote) {
        params.push(cleanNote);
        sets.push(`courier_note = $${params.length}`);
      }
      params.push(cleanIds);
      const { rows } = await client.query(
        `UPDATE orders
         SET ${sets.join(', ')}
         WHERE id = ANY($${params.length}::int[])
         RETURNING id, order_number, status, courier_note`,
        params
      );
      await client.query('COMMIT');
      return { ok: true, updatedCount: rows.length, updated: rows };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  const store = getMemoryStore();
  let updatedCount = 0;
  const targets = store.orders.filter((ord) => cleanIds.includes(Number(ord.id)));
  if (cleanStatus !== null) {
    const netStockDelta = new Map();
    const couponDelta = new Map();
    for (const ord of targets) {
      const action = getOrderStatusStockAction(ord.status, cleanStatus);
      if (action === 'none') continue;
      for (const item of ord.items || []) {
        const pid = Number(item.product_id);
        const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
        if (!Number.isInteger(pid) || pid <= 0 || qty <= 0) continue;
        netStockDelta.set(pid, (netStockDelta.get(pid) || 0) + (action === 'restore' ? qty : -qty));
      }
      const cc = normalizeCouponCode(ord.coupon_code);
      if (cc) couponDelta.set(cc, (couponDelta.get(cc) || 0) + (action === 'restore' ? -1 : 1));
    }
    for (const [pid, delta] of netStockDelta.entries()) {
      const prod = store.products.find((p) => Number(p.id) === pid);
      if (prod && delta < 0 && Number(prod.stock) + delta < 0) {
        return {
          ok: false,
          status: 400,
          error: `"${prod.name}" পুনরায় চালু করতে পর্যাপ্ত স্টক নেই (বর্তমান স্টক: ${prod.stock})।`,
        };
      }
    }
    for (const [pid, delta] of netStockDelta.entries()) {
      const prod = store.products.find((p) => Number(p.id) === pid);
      if (prod && delta !== 0) prod.stock = Math.max(0, Number(prod.stock) + delta);
    }
    for (const [cc, delta] of couponDelta.entries()) {
      const memCoupon = (store.coupons || []).find((c) => c.code === cc);
      if (memCoupon && delta !== 0) {
        memCoupon.used_count = Math.max(0, (memCoupon.used_count || 0) + delta);
      }
    }
  }
  for (const ord of targets) {
    if (cleanStatus !== null) ord.status = cleanStatus;
    if (hasNote) ord.courier_note = cleanNote;
    updatedCount += 1;
  }
  return { ok: true, updatedCount };
}

export async function getAdminOverview() {
  const [products, categories, orders, statusInfo] = await Promise.all([
    listProducts({ includeInactive: true }),
    listCategoriesWithSubcategories(),
    listOrders(),
    getAdminSetupStatus(),
  ]);

  const activeRevenue = roundMoney(
    orders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + Number(o.total || 0), 0)
  );

  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;
  const totalSubcategories = categories.reduce(
    (sum, c) => sum + (c.subcategories ? c.subcategories.length : 0),
    0
  );

  const lowStockProducts = getLowStockProducts(products, LOW_STOCK_THRESHOLD);
  const salesOrders = orders.map((o) => ({
    total: roundMoney(Number(o.total) || 0),
    status: o.status,
    created_at: o.created_at,
  }));

  return {
    databaseMode: statusInfo.databaseMode,
    metrics: {
      totalRevenue: activeRevenue,
      totalOrders: orders.length,
      pendingOrders: pendingOrdersCount,
      totalProducts: products.length,
      activeProducts: products.filter((p) => p.is_active).length,
      lowStockCount: lowStockProducts.length,
      totalCategories: categories.length,
      totalSubcategories,
    },
    lowStockThreshold: LOW_STOCK_THRESHOLD,
    lowStockProducts: lowStockProducts.slice(0, 12).map((p) => ({
      id: Number(p.id),
      name: p.name,
      sku: p.sku,
      stock: Math.max(0, Math.floor(Number(p.stock) || 0)),
      price: roundMoney(Number(p.price) || 0),
      category_name: p.category_name || '',
      image_url: p.image_url || '',
    })),
    salesOrders,
    recentOrders: orders.slice(0, 6),
  };
}

export async function updateReferralRuleSettings(payload) {
  const orderAmountRaw = Number(payload?.referral_order_amount);
  const commissionRaw = Number(payload?.referral_commission);

  const orderAmount = Number.isFinite(orderAmountRaw) ? roundMoney(orderAmountRaw) : NaN;
  const commission = Number.isFinite(commissionRaw) ? roundMoney(commissionRaw) : NaN;

  if (!Number.isFinite(orderAmount) || orderAmount < 1) {
    return {
      ok: false,
      status: 400,
      error: 'কমপক্ষে ৳১ অর্ডার মূল্য নির্ধারণ করুন।',
    };
  }
  if (!Number.isFinite(commission) || commission < 0 || commission > orderAmount) {
    return {
      ok: false,
      status: 400,
      error: 'কমিশনের পরিমাণ ০ থেকে অর্ডার মূল্যের মধ্যে হতে হবে।',
    };
  }

  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      `UPDATE settings
       SET referral_order_amount = $1,
           referral_commission = $2,
           updated_at = NOW()
       WHERE id = 1
       RETURNING referral_order_amount, referral_commission`,
      [orderAmount, commission]
    );
    if (!rows[0]) {
      return { ok: false, status: 500, error: 'রেফারেল নিয়ম সংরক্ষণ করা যায়নি।' };
    }
    return {
      ok: true,
      rule: {
        order_amount: roundMoney(Number(rows[0].referral_order_amount)),
        commission: roundMoney(Number(rows[0].referral_commission)),
      },
    };
  }

  const store = getMemoryStore();
  store.settings.referral_order_amount = orderAmount;
  store.settings.referral_commission = commission;
  return {
    ok: true,
    rule: {
      order_amount: orderAmount,
      commission,
    },
  };
}

export async function getReferralDashboard() {
  const [settings, orders] = await Promise.all([getSiteSettings(), listOrders()]);
  const ruleOrderAmount = Math.max(
    1,
    roundMoney(Number(settings?.referral_order_amount) || 100)
  );
  const ruleCommission = Math.max(
    0,
    Number.isFinite(Number(settings?.referral_commission))
      ? roundMoney(Number(settings.referral_commission))
      : 20
  );

  let payouts = [];
  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      `SELECT id, referral_number, amount, deducted_order_value,
              payment_method, note, created_at
       FROM referral_payouts
       ORDER BY created_at DESC, id DESC`
    );
    payouts = rows.map(mapPayoutRow);
  } else {
    const store = getMemoryStore();
    payouts = [...(store.referral_payouts || [])].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }

  const ledger = calculateReferralLedger(
    orders,
    payouts,
    ruleOrderAmount,
    ruleCommission
  );

  return {
    rule: {
      order_amount: ruleOrderAmount,
      commission: ruleCommission,
    },
    rows: ledger.rows,
    totals: ledger.totals,
  };
}

const ALLOWED_PAYOUT_METHODS = new Set([
  'বিকাশ',
  'নগদ',
  'রকেট',
  'ব্যাংক ট্রান্সফার',
  'নগদ টাকা',
  'কুপন কোড',
]);

export async function recordReferralPayout(payload) {
  const referralNumber = normalizeReferralNumber(payload?.referral_number);
  if (!referralNumber || referralNumber.length < 6) {
    return { ok: false, status: 400, error: 'সঠিক রেফারেল নম্বর নির্বাচন করুন।' };
  }

  const amount = roundMoney(Number(payload?.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, status: 400, error: 'কমিশনের সঠিক পরিমাণ লিখুন।' };
  }

  const rawMethod = String(payload?.payment_method || 'বিকাশ').trim();
  const paymentMethod = ALLOWED_PAYOUT_METHODS.has(rawMethod) ? rawMethod : 'বিকাশ';
  const rawNote = String(payload?.note || '').trim().slice(0, 300);
  const isCouponPayout = paymentMethod === 'কুপন কোড';

  let couponToCreate = null;
  if (isCouponPayout) {
    const allowedPhone = normalizeCouponPhone(referralNumber);
    if (!allowedPhone) {
      return {
        ok: false,
        status: 400,
        error: 'কুপন কোড তৈরি করতে রেফারেল নম্বরটি সঠিক ১১ ডিজিটের মোবাইল নম্বর হতে হবে।',
      };
    }
    const cleanCode = normalizeCouponCode(payload?.coupon_code);
    if (cleanCode.length < 2) {
      return {
        ok: false,
        status: 400,
        error: 'অনুগ্রহ করে কমপক্ষে ২ অক্ষরের একটি সঠিক কুপন কোড লিখুন (ইংরেজি অক্ষর বা সংখ্যা)।',
      };
    }
    const checkedCoupon = validateCouponPayload({
      code: cleanCode,
      discount_type: 'fixed',
      discount_value: amount,
      min_order_amount: 0,
      max_uses: 1,
      max_uses_per_phone: 1,
      target_scope: 'specific',
      allowed_phones: [allowedPhone],
      expires_at: null,
      is_active: true,
    });
    if (!checkedCoupon.ok) {
      return { ok: false, status: 400, error: checkedCoupon.error };
    }
    couponToCreate = checkedCoupon.clean;
  }

  const note = isCouponPayout
    ? rawNote
      ? `কুপন কোড: ${couponToCreate.code} · ${rawNote}`.slice(0, 300)
      : `কুপন কোড: ${couponToCreate.code}`
    : rawNote;

  const pool = await getPostgresPool();
  if (pool) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('LOCK TABLE referral_payouts IN EXCLUSIVE MODE');

      const settingsRes = await client.query(
        `SELECT referral_order_amount, referral_commission
         FROM settings WHERE id = 1`
      );
      const ruleOrderAmount = Math.max(
        1,
        roundMoney(Number(settingsRes.rows[0]?.referral_order_amount) || 100)
      );
      const ruleCommission = Math.max(
        0,
        Number.isFinite(Number(settingsRes.rows[0]?.referral_commission))
          ? roundMoney(Number(settingsRes.rows[0].referral_commission))
          : 20
      );

      if (ruleCommission <= 0) {
        await client.query('ROLLBACK');
        return {
          ok: false,
          status: 400,
          error: 'কমিশন হার ০ টাকা সেট করা আছে। আগে কমিশন নিয়ম আপডেট করুন।',
        };
      }

      const [ordersRes, payoutsRes] = await Promise.all([
        client.query(
          `SELECT id, order_number, customer_name, status, subtotal,
                  delivery_charge, total, referral_number, created_at
           FROM orders
           WHERE status <> 'cancelled' AND referral_number <> ''`
        ),
        client.query(
          `SELECT id, referral_number, amount, deducted_order_value,
                  payment_method, note, created_at
           FROM referral_payouts`
        ),
      ]);

      const ledgerBefore = calculateReferralLedger(
        ordersRes.rows.map((r) => mapOrderRow(r)),
        payoutsRes.rows.map(mapPayoutRow),
        ruleOrderAmount,
        ruleCommission
      );
      const row = ledgerBefore.rows.find((r) => r.referral_number === referralNumber);
      if (!row || row.payable_commission <= 0) {
        await client.query('ROLLBACK');
        return { ok: false, status: 400, error: 'এই নম্বরে কোনো প্রাপ্য কমিশন বাকি নেই।' };
      }
      if (amount > row.payable_commission + 0.009) {
        await client.query('ROLLBACK');
        return {
          ok: false,
          status: 400,
          error: 'প্রাপ্য কমিশনের চেয়ে বেশি টাকা পরিশোধ করা যাবে না।',
        };
      }

      let createdCoupon = null;
      if (couponToCreate) {
        const couponInsert = await client.query(
          `INSERT INTO coupons (
             code, discount_type, discount_value, min_order_amount,
             max_uses, max_uses_per_phone, target_scope, allowed_phones,
             expires_at, is_active
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10)
           RETURNING *`,
          [
            couponToCreate.code,
            couponToCreate.discount_type,
            couponToCreate.discount_value,
            couponToCreate.min_order_amount,
            couponToCreate.max_uses,
            couponToCreate.max_uses_per_phone,
            couponToCreate.target_scope,
            JSON.stringify(couponToCreate.allowed_phones || []),
            couponToCreate.expires_at,
            couponToCreate.is_active,
          ]
        );
        createdCoupon = mapCouponRow(couponInsert.rows[0]);
      }

      const deductedOrderValue = computePayoutDeduction(
        amount,
        row.remaining_order_value,
        ruleOrderAmount,
        ruleCommission
      );

      const insertRes = await client.query(
        `INSERT INTO referral_payouts (
           referral_number, amount, deducted_order_value,
           payment_method, note
         ) VALUES ($1, $2, $3, $4, $5)
         RETURNING id, referral_number, amount, deducted_order_value,
                   payment_method, note, created_at`,
        [referralNumber, amount, deductedOrderValue, paymentMethod, note]
      );

      await client.query('COMMIT');
      const dashboard = await getReferralDashboard();
      return {
        ok: true,
        payout: mapPayoutRow(insertRes.rows[0]),
        coupon: createdCoupon,
        dashboard,
      };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      if (err?.code === '23505') {
        return { ok: false, status: 409, error: 'এই কুপন কোডটি ইতোমধ্যেই রয়েছে।' };
      }
      return {
        ok: false,
        status: 500,
        error: 'কমিশন পরিশোধ সংরক্ষণ করা যায়নি।',
      };
    } finally {
      client.release();
    }
  }

  // Memory fallback
  const store = getMemoryStore();
  const ruleOrderAmount = Math.max(
    1,
    roundMoney(Number(store.settings?.referral_order_amount) || 100)
  );
  const ruleCommission = Math.max(
    0,
    Number.isFinite(Number(store.settings?.referral_commission))
      ? roundMoney(Number(store.settings.referral_commission))
      : 20
  );
  if (ruleCommission <= 0) {
    return {
      ok: false,
      status: 400,
      error: 'কমিশন হার ০ টাকা সেট করা আছে। আগে কমিশন নিয়ম আপডেট করুন।',
    };
  }
  const ledgerBefore = calculateReferralLedger(
    store.orders,
    store.referral_payouts || [],
    ruleOrderAmount,
    ruleCommission
  );
  const row = ledgerBefore.rows.find((r) => r.referral_number === referralNumber);
  if (!row || row.payable_commission <= 0) {
    return { ok: false, status: 400, error: 'এই নম্বরে কোনো প্রাপ্য কমিশন বাকি নেই।' };
  }
  if (amount > row.payable_commission + 0.009) {
    return {
      ok: false,
      status: 400,
      error: 'প্রাপ্য কমিশনের চেয়ে বেশি টাকা পরিশোধ করা যাবে না।',
    };
  }

  let createdCoupon = null;
  if (couponToCreate) {
    if (!Array.isArray(store.coupons)) store.coupons = [];
    if (store.coupons.some((item) => item.code === couponToCreate.code)) {
      return { ok: false, status: 409, error: 'এই কুপন কোডটি ইতোমধ্যেই রয়েছে।' };
    }
    createdCoupon = {
      id: store.seq.coupon++,
      ...couponToCreate,
      used_count: 0,
      created_at: new Date().toISOString(),
    };
    store.coupons.unshift(createdCoupon);
  }

  const deductedOrderValue = computePayoutDeduction(
    amount,
    row.remaining_order_value,
    ruleOrderAmount,
    ruleCommission
  );
  if (!Array.isArray(store.referral_payouts)) store.referral_payouts = [];
  const payout = {
    id: store.seq.payout++,
    referral_number: referralNumber,
    amount,
    deducted_order_value: deductedOrderValue,
    payment_method: paymentMethod,
    note,
    created_at: new Date().toISOString(),
  };
  store.referral_payouts.unshift(payout);
  const dashboard = await getReferralDashboard();
  return { ok: true, payout, coupon: createdCoupon, dashboard };
}

export async function deleteReferralPayout(id) {
  const payoutId = Number(id);
  if (!Number.isInteger(payoutId) || payoutId <= 0) {
    return { ok: false, status: 400, error: 'অবৈধ পেআউট আইডি।' };
  }

  const pool = await getPostgresPool();
  if (pool) {
    const { rowCount } = await pool.query(`DELETE FROM referral_payouts WHERE id = $1`, [payoutId]);
    if (!rowCount) return { ok: false, status: 404, error: 'পেমেন্ট রেকর্ড পাওয়া যায়নি।' };
    const dashboard = await getReferralDashboard();
    return { ok: true, dashboard };
  }

  const store = getMemoryStore();
  const prevLen = (store.referral_payouts || []).length;
  store.referral_payouts = (store.referral_payouts || []).filter((p) => Number(p.id) !== payoutId);
  if (store.referral_payouts.length === prevLen) {
    return { ok: false, status: 404, error: 'পেমেন্ট রেকর্ড পাওয়া যায়নি।' };
  }
  const dashboard = await getReferralDashboard();
  return { ok: true, dashboard };
}

/* ===========================
   HERO SLIDER IMAGES
   =========================== */

function mapHeroSlideRow(row) {
  return {
    id: Number(row.id),
    image_url: String(row.image_url || ''),
    product_id: row.product_id ? Number(row.product_id) : null,
    product_name: String(row.product_name || ''),
    product_slug: String(row.product_slug || ''),
    product_sku: String(row.product_sku || ''),
    display_order: Number(row.display_order || 0),
    created_at: row.created_at,
  };
}

export async function listHeroSlides() {
  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      `SELECT
         s.id,
         s.image_url,
         s.product_id,
         s.display_order,
         s.created_at,
         COALESCE(p.name, '') AS product_name,
         COALESCE(p.slug, '') AS product_slug,
         COALESCE(p.sku, '') AS product_sku
       FROM hero_slides s
       LEFT JOIN products p ON p.id = s.product_id
       ORDER BY s.display_order ASC, s.id ASC`
    );
    return rows.map(mapHeroSlideRow);
  }

  const store = getMemoryStore();
  if (!Array.isArray(store.hero_slides)) {
    store.hero_slides = SEED_HERO_SLIDES.map((s, idx) => {
      const matchedProd =
        store.products.find((p) => p.sku === s.product_sku) || store.products[0] || null;
      return {
        id: idx + 1,
        image_url: s.image_url,
        product_id: matchedProd ? Number(matchedProd.id) : null,
        display_order: s.display_order ?? idx + 1,
        created_at: new Date().toISOString(),
      };
    });
  }
  return [...store.hero_slides]
    .map((s) => {
      const prod = s.product_id
        ? store.products.find((p) => Number(p.id) === Number(s.product_id))
        : null;
      return mapHeroSlideRow({
        ...s,
        product_name: prod?.name || s.product_name || '',
        product_slug: prod?.slug || s.product_slug || '',
        product_sku: prod?.sku || s.product_sku || '',
      });
    })
    .sort((a, b) => {
      const diff = Number(a.display_order || 0) - Number(b.display_order || 0);
      if (diff !== 0) return diff;
      return Number(a.id) - Number(b.id);
    });
}

export async function createHeroSlide(payload) {
  const imageUrl = String(payload?.image_url || '').trim();
  const productId = Number(payload?.product_id);
  const displayOrder = Math.max(0, Math.round(Number(payload?.display_order) || 0));

  if (!imageUrl || !isSafeImageUrl(imageUrl)) {
    return {
      ok: false,
      status: 400,
      error: 'সঠিক ছবির লিংক দিন (https://... অথবা /images/...)।',
    };
  }
  if (!Number.isInteger(productId) || productId <= 0) {
    return {
      ok: false,
      status: 400,
      error: 'অনুগ্রহ করে তালিকা থেকে একটি পণ্য নির্বাচন করুন।',
    };
  }

  const pool = await getPostgresPool();
  if (pool) {
    const prodRes = await pool.query(
      `SELECT id, name, slug, sku FROM products WHERE id = $1 LIMIT 1`,
      [productId]
    );
    const prod = prodRes.rows[0];
    if (!prod) {
      return { ok: false, status: 404, error: 'নির্বাচিত পণ্যটি পাওয়া যায়নি।' };
    }
    const { rows } = await pool.query(
      `INSERT INTO hero_slides (image_url, product_id, display_order)
       VALUES ($1, $2, $3)
       RETURNING id, image_url, product_id, display_order, created_at`,
      [imageUrl, productId, displayOrder]
    );
    return {
      ok: true,
      slide: mapHeroSlideRow({
        ...rows[0],
        product_name: prod.name,
        product_slug: prod.slug,
        product_sku: prod.sku,
      }),
    };
  }

  const store = getMemoryStore();
  const prod = store.products.find((p) => Number(p.id) === productId);
  if (!prod) {
    return { ok: false, status: 404, error: 'নির্বাচিত পণ্যটি পাওয়া যায়নি।' };
  }
  if (!Array.isArray(store.hero_slides)) store.hero_slides = [];
  if (!store.seq.heroSlide) store.seq.heroSlide = store.hero_slides.length + 1;
  const slide = {
    id: store.seq.heroSlide++,
    image_url: imageUrl,
    product_id: productId,
    display_order: displayOrder,
    created_at: new Date().toISOString(),
  };
  store.hero_slides.push(slide);
  return {
    ok: true,
    slide: mapHeroSlideRow({
      ...slide,
      product_name: prod.name,
      product_slug: prod.slug,
      product_sku: prod.sku,
    }),
  };
}

export async function updateHeroSlide(id, payload) {
  const slideId = Number(id);
  if (!Number.isInteger(slideId) || slideId <= 0) {
    return { ok: false, status: 400, error: 'অবৈধ স্লাইড আইডি।' };
  }

  const imageUrl = String(payload?.image_url || '').trim();
  const productId = Number(payload?.product_id);
  const displayOrder = Math.max(0, Math.round(Number(payload?.display_order) || 0));

  if (!imageUrl || !isSafeImageUrl(imageUrl)) {
    return {
      ok: false,
      status: 400,
      error: 'সঠিক ছবির লিংক দিন (https://... অথবা /images/...)।',
    };
  }
  if (!Number.isInteger(productId) || productId <= 0) {
    return {
      ok: false,
      status: 400,
      error: 'অনুগ্রহ করে তালিকা থেকে একটি পণ্য নির্বাচন করুন।',
    };
  }

  const pool = await getPostgresPool();
  if (pool) {
    const existingRes = await pool.query(
      `SELECT image_url FROM hero_slides WHERE id = $1 LIMIT 1`,
      [slideId]
    );
    if (!existingRes.rows[0]) return { ok: false, status: 404, error: 'স্লাইড পাওয়া যায়নি।' };
    const prevImageUrl = String(existingRes.rows[0].image_url || '').trim();

    const prodRes = await pool.query(
      `SELECT id, name, slug, sku FROM products WHERE id = $1 LIMIT 1`,
      [productId]
    );
    const prod = prodRes.rows[0];
    if (!prod) {
      return { ok: false, status: 404, error: 'নির্বাচিত পণ্যটি পাওয়া যায়নি।' };
    }
    const { rows } = await pool.query(
      `UPDATE hero_slides
       SET image_url = $1, product_id = $2, display_order = $3
       WHERE id = $4
       RETURNING id, image_url, product_id, display_order, created_at`,
      [imageUrl, productId, displayOrder, slideId]
    );
    if (!rows[0]) return { ok: false, status: 404, error: 'স্লাইড পাওয়া যায়নি।' };
    if (prevImageUrl && prevImageUrl !== imageUrl) {
      await cleanupUnusedGitHubImages([prevImageUrl], { reason: 'hero-slide-replaced' });
    }
    return {
      ok: true,
      slide: mapHeroSlideRow({
        ...rows[0],
        product_name: prod.name,
        product_slug: prod.slug,
        product_sku: prod.sku,
      }),
    };
  }

  const store = getMemoryStore();
  const prod = store.products.find((p) => Number(p.id) === productId);
  if (!prod) {
    return { ok: false, status: 404, error: 'নির্বাচিত পণ্যটি পাওয়া যায়নি।' };
  }
  const slide = (store.hero_slides || []).find((s) => Number(s.id) === slideId);
  if (!slide) return { ok: false, status: 404, error: 'স্লাইড পাওয়া যায়নি।' };
  const prevImageUrl = String(slide.image_url || '').trim();
  slide.image_url = imageUrl;
  slide.product_id = productId;
  slide.display_order = displayOrder;
  if (prevImageUrl && prevImageUrl !== imageUrl) {
    await cleanupUnusedGitHubImages([prevImageUrl], { reason: 'hero-slide-replaced' });
  }
  return {
    ok: true,
    slide: mapHeroSlideRow({
      ...slide,
      product_name: prod.name,
      product_slug: prod.slug,
      product_sku: prod.sku,
    }),
  };
}

export async function deleteHeroSlide(id) {
  const slideId = Number(id);
  if (!Number.isInteger(slideId) || slideId <= 0) {
    return { ok: false, status: 400, error: 'অবৈধ স্লাইড আইডি।' };
  }

  const pool = await getPostgresPool();
  if (pool) {
    const existingRes = await pool.query(`SELECT image_url FROM hero_slides WHERE id = $1 LIMIT 1`, [slideId]);
    if (!existingRes.rows[0]) return { ok: false, status: 404, error: 'স্লাইড পাওয়া যায়নি।' };
    const oldImageUrl = existingRes.rows[0].image_url;
    const { rowCount } = await pool.query(`DELETE FROM hero_slides WHERE id = $1`, [slideId]);
    if (!rowCount) return { ok: false, status: 404, error: 'স্লাইড পাওয়া যায়নি।' };
    await cleanupUnusedGitHubImages([oldImageUrl], { reason: 'hero-slide-deleted' });
    return { ok: true };
  }

  const store = getMemoryStore();
  const slides = store.hero_slides || [];
  const target = slides.find((s) => Number(s.id) === slideId);
  if (!target) {
    return { ok: false, status: 404, error: 'স্লাইড পাওয়া যায়নি।' };
  }
  const oldImageUrl = target.image_url;
  store.hero_slides = slides.filter((s) => Number(s.id) !== slideId);
  await cleanupUnusedGitHubImages([oldImageUrl], { reason: 'hero-slide-deleted' });
  return { ok: true };
}

/* ===========================
   PRODUCT REVIEWS & RATINGS
   =========================== */

function mapReviewRow(row) {
  return {
    id: Number(row.id),
    product_id: Number(row.product_id),
    reviewer_name: String(row.reviewer_name || ''),
    rating: Math.max(1, Math.min(5, Math.floor(Number(row.rating) || 1))),
    comment: String(row.comment || ''),
    created_at: row.created_at,
  };
}

export async function listProductReviews(productId) {
  const prodId = Number(productId);
  if (!Number.isInteger(prodId) || prodId <= 0) {
    return { reviews: [], summary: calculateReviewSummary([]) };
  }

  const pool = await getPostgresPool();
  let reviews = [];
  if (pool) {
    const { rows } = await pool.query(
      `SELECT id, product_id, reviewer_name, rating, comment, created_at
       FROM product_reviews
       WHERE product_id = $1
       ORDER BY created_at DESC, id DESC`,
      [prodId]
    );
    reviews = rows.map(mapReviewRow);
  } else {
    const store = getMemoryStore();
    reviews = (store.product_reviews || [])
      .filter((r) => Number(r.product_id) === prodId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map(mapReviewRow);
  }

  return {
    reviews,
    summary: calculateReviewSummary(reviews),
  };
}

export async function createProductReview(productId, payload) {
  const prodId = Number(productId);
  if (!Number.isInteger(prodId) || prodId <= 0) {
    return { ok: false, status: 400, error: 'অবৈধ পণ্য আইডি।' };
  }

  const checked = validateReviewPayload(payload);
  if (!checked.valid) {
    const firstError = Object.values(checked.errors)[0] || 'রিভিউয়ের তথ্য সঠিকভাবে পূরণ করুন।';
    return { ok: false, status: 400, error: firstError, errors: checked.errors };
  }

  const { reviewer_name, rating, comment } = checked.clean;
  const pool = await getPostgresPool();

  if (pool) {
    try {
      const prodRes = await pool.query(
        'SELECT id, is_active FROM products WHERE id = $1 LIMIT 1',
        [prodId]
      );
      if (!prodRes.rows[0] || prodRes.rows[0].is_active === false) {
        return { ok: false, status: 404, error: 'পণ্যটি পাওয়া যায়নি।' };
      }

      // Guard against accidental/rapid duplicate submission within 60 seconds
      const dupRes = await pool.query(
        `SELECT id FROM product_reviews
         WHERE product_id = $1
           AND LOWER(reviewer_name) = LOWER($2)
           AND comment = $3
           AND created_at >= NOW() - INTERVAL '60 seconds'
         LIMIT 1`,
        [prodId, reviewer_name, comment]
      );
      if (dupRes.rows[0]) {
        return {
          ok: false,
          status: 429,
          error: 'এই রিভিউটি ইতোমধ্যেই জমা হয়েছে। অনুগ্রহ করে একটু অপেক্ষা করুন।',
        };
      }

      const { rows } = await pool.query(
        `INSERT INTO product_reviews (product_id, reviewer_name, rating, comment)
         VALUES ($1, $2, $3, $4)
         RETURNING id, product_id, reviewer_name, rating, comment, created_at`,
        [prodId, reviewer_name, rating, comment]
      );

      const { reviews, summary } = await listProductReviews(prodId);
      return { ok: true, review: mapReviewRow(rows[0]), reviews, summary };
    } catch {
      return { ok: false, status: 500, error: 'রিভিউ সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।' };
    }
  }

  const store = getMemoryStore();
  const product = store.products.find((p) => Number(p.id) === prodId);
  if (!product || product.is_active === false) {
    return { ok: false, status: 404, error: 'পণ্যটি পাওয়া যায়নি।' };
  }
  if (!Array.isArray(store.product_reviews)) store.product_reviews = [];

  const cutoff = Date.now() - 60_000;
  const hasDup = store.product_reviews.some(
    (r) =>
      Number(r.product_id) === prodId &&
      r.reviewer_name.toLowerCase() === reviewer_name.toLowerCase() &&
      r.comment === comment &&
      new Date(r.created_at).getTime() >= cutoff
  );
  if (hasDup) {
    return {
      ok: false,
      status: 429,
      error: 'এই রিভিউটি ইতোমধ্যেই জমা হয়েছে। অনুগ্রহ করে একটু অপেক্ষা করুন।',
    };
  }

  if (!store.seq.review) store.seq.review = store.product_reviews.length + 1;
  const review = {
    id: store.seq.review++,
    product_id: prodId,
    reviewer_name,
    rating,
    comment,
    created_at: new Date().toISOString(),
  };
  store.product_reviews.unshift(review);

  const { reviews, summary } = await listProductReviews(prodId);
  return { ok: true, review, reviews, summary };
}

/**
 * Admin: returns reviews grouped strictly under products that have at least 1 review.
 */
export async function getAdminReviewsGrouped() {
  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      `SELECT
         r.id, r.product_id, r.reviewer_name, r.rating, r.comment, r.created_at,
         p.name AS product_name, p.sku AS product_sku, p.image_url AS product_image_url,
         c.name AS category_name
       FROM product_reviews r
       INNER JOIN products p ON p.id = r.product_id
       LEFT JOIN categories c ON c.id = p.category_id
       ORDER BY r.created_at DESC, r.id DESC`
    );
    return groupReviewsByProduct(rows);
  }

  const store = getMemoryStore();
  const productsById = new Map(
    store.products.map((p) => {
      const cat = store.categories.find((c) => c.id === p.category_id);
      return [
        Number(p.id),
        {
          id: Number(p.id),
          name: p.name,
          sku: p.sku,
          image_url: p.image_url || '',
          category_name: cat ? cat.name : '',
        },
      ];
    })
  );
  const validReviews = (store.product_reviews || []).filter((r) =>
    productsById.has(Number(r.product_id))
  );
  return groupReviewsByProduct(validReviews, productsById);
}

export async function deleteProductReview(id) {
  const reviewId = Number(id);
  if (!Number.isInteger(reviewId) || reviewId <= 0) {
    return { ok: false, status: 400, error: 'অবৈধ রিভিউ আইডি।' };
  }

  const pool = await getPostgresPool();
  if (pool) {
    const { rowCount } = await pool.query('DELETE FROM product_reviews WHERE id = $1', [reviewId]);
    if (!rowCount) {
      return { ok: false, status: 404, error: 'রিভিউটি পাওয়া যায়নি।' };
    }
    const grouped = await getAdminReviewsGrouped();
    return { ok: true, ...grouped };
  }

  const store = getMemoryStore();
  const prevLen = (store.product_reviews || []).length;
  store.product_reviews = (store.product_reviews || []).filter((r) => Number(r.id) !== reviewId);
  if (store.product_reviews.length === prevLen) {
    return { ok: false, status: 404, error: 'রিভিউটি পাওয়া যায়নি।' };
  }
  const grouped = await getAdminReviewsGrouped();
  return { ok: true, ...grouped };
}

/* ===========================
   PUBLIC ORDER TRACKING & REFERRAL CHECK
   =========================== */

/**
 * Lists all orders matching the normalized customer_phone (Bangla or ASCII digits).
 * Parameterized query with phone digit normalization.
 */
export async function trackOrdersByPhone(rawPhone) {
  const phoneDigits = normalizePhoneDigits(rawPhone);
  if (!isValidBangladeshiPhone(phoneDigits)) {
    return {
      ok: false,
      status: 400,
      error: BD_PHONE_ERROR,
    };
  }

  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      `SELECT id, order_number, customer_name, customer_phone, delivery_address,
              order_notes, payment_method, status,
              subtotal, delivery_zone, delivery_charge, coupon_code, discount_amount, total, courier_note, created_at
       FROM orders
       WHERE regexp_replace(
         translate(customer_phone, '০১২৩৪৫৬৭৮৯', '0123456789'),
         '\\D', '', 'g'
       ) = $1
       ORDER BY created_at DESC, id DESC`,
      [phoneDigits]
    );
    if (rows.length === 0) {
      return {
        ok: false,
        status: 404,
        error: 'এই মোবাইল নম্বরের সাথে কোনো অর্ডার পাওয়া যায়নি।',
      };
    }

    const orderIds = rows.map((r) => Number(r.id));
    const { rows: itemRows } = await pool.query(
      `SELECT id, order_id, product_id, product_name, unit_price, quantity, line_total
       FROM order_items
       WHERE order_id = ANY($1::int[])
       ORDER BY id ASC`,
      [orderIds]
    );
    const itemsByOrder = new Map();
    for (const row of itemRows) {
      const mapped = mapOrderItemRow(row);
      const oid = Number(mapped.order_id);
      if (!itemsByOrder.has(oid)) itemsByOrder.set(oid, []);
      itemsByOrder.get(oid).push(mapped);
    }

    return {
      ok: true,
      orders: rows.map((ord) => mapOrderRow(ord, itemsByOrder.get(Number(ord.id)) || [])),
    };
  }

  const store = getMemoryStore();
  const matched = store.orders
    .filter((o) => normalizePhoneDigits(o.customer_phone) === phoneDigits)
    .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
  if (matched.length === 0) {
    return {
      ok: false,
      status: 404,
      error: 'এই মোবাইল নম্বরের সাথে কোনো অর্ডার পাওয়া যায়নি।',
    };
  }
  return {
    ok: true,
    orders: matched.map((ord) => ({
      id: ord.id,
      order_number: ord.order_number,
      customer_name: ord.customer_name,
      customer_phone: ord.customer_phone,
      delivery_address: ord.delivery_address,
      order_notes: ord.order_notes || '',
      payment_method: ord.payment_method,
      status: ord.status,
      subtotal: ord.subtotal,
      delivery_zone: ord.delivery_zone || 'inside_dhaka',
      delivery_charge: ord.delivery_charge,
      coupon_code: ord.coupon_code || '',
      discount_amount: ord.discount_amount || 0,
      courier_note: ord.courier_note || '',
      total: ord.total,
      created_at: ord.created_at,
      items: ord.items || [],
    })),
  };
}

/**
 * Privacy-safe public referral partner summary.
 * Never exposes customer phone numbers, addresses, or order notes.
 */
export async function checkReferralPartnerBalance(rawReferralNumber) {
  const refNumber = normalizeReferralNumber(rawReferralNumber);
  if (!isValidBangladeshiPhone(refNumber)) {
    return {
      ok: false,
      status: 400,
      error: BD_PHONE_ERROR,
    };
  }

  const [settings, pool] = await Promise.all([getSiteSettings(), getPostgresPool()]);
  const ruleOrderAmount = Math.max(
    1,
    roundMoney(Number(settings?.referral_order_amount) || 100)
  );
  const ruleCommission = Math.max(
    0,
    Number.isFinite(Number(settings?.referral_commission))
      ? roundMoney(Number(settings.referral_commission))
      : 20
  );

  let matchingOrders = [];
  let matchingPayouts = [];

  if (pool) {
    const [ordersRes, payoutsRes] = await Promise.all([
      pool.query(
        `SELECT id, order_number, customer_name, status, subtotal,
                delivery_charge, total, referral_number, created_at
         FROM orders
         WHERE referral_number = $1 AND status <> 'cancelled'
         ORDER BY created_at DESC, id DESC`,
        [refNumber]
      ),
      pool.query(
        `SELECT id, referral_number, amount, deducted_order_value,
                payment_method, note, created_at
         FROM referral_payouts
         WHERE referral_number = $1
         ORDER BY created_at DESC, id DESC`,
        [refNumber]
      ),
    ]);
    matchingOrders = ordersRes.rows.map((r) => mapOrderRow(r));
    matchingPayouts = payoutsRes.rows.map(mapPayoutRow);
  } else {
    const store = getMemoryStore();
    matchingOrders = (store.orders || []).filter(
      (o) => normalizeReferralNumber(o.referral_number) === refNumber && o.status !== 'cancelled'
    );
    matchingPayouts = (store.referral_payouts || []).filter(
      (p) => normalizeReferralNumber(p.referral_number) === refNumber
    );
  }

  const ledger = calculateReferralLedger(
    matchingOrders,
    matchingPayouts,
    ruleOrderAmount,
    ruleCommission
  );
  const entry = ledger.rows[0] || {
    referral_number: refNumber,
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

  return {
    ok: true,
    rule: {
      order_amount: ruleOrderAmount,
      commission: ruleCommission,
    },
    partner: {
      referral_number: entry.referral_number,
      order_count: entry.order_count,
      pending_order_count: entry.pending_order_count ?? 0,
      delivered_order_count: entry.delivered_order_count ?? 0,
      gross_order_value: entry.gross_order_value,
      deducted_order_value: entry.deducted_order_value,
      remaining_order_value: entry.remaining_order_value,
      payable_commission: entry.payable_commission,
      paid_commission: entry.paid_commission,
      orders: (entry.orders || [])
        .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
        .slice(0, 50)
        .map((o) => ({
          order_number: o.order_number,
          customer_hint: maskCustomerName(o.customer_name),
          status: o.status,
          product_value: o.product_value,
          commission_eligible: Boolean(o.commission_eligible),
          created_at: o.created_at,
        })),
      payouts: (entry.payouts || []).slice(0, 50).map((p) => ({
        id: p.id,
        amount: p.amount,
        deducted_order_value: p.deducted_order_value,
        payment_method: p.payment_method,
        created_at: p.created_at,
      })),
    },
  };
}

/* ===========================
   COUPONS REPOSITORY
   =========================== */

export async function listCoupons() {
  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      'SELECT * FROM coupons ORDER BY created_at DESC, id DESC'
    );
    return rows.map(mapCouponRow);
  }
  const store = getMemoryStore();
  return [...(store.coupons || [])].sort(
    (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
  );
}

export async function createCoupon(payload) {
  const checked = validateCouponPayload(payload);
  if (!checked.ok) return { ok: false, status: 400, error: checked.error };
  const c = checked.clean;

  const pool = await getPostgresPool();
  if (pool) {
    try {
      const { rows } = await pool.query(
        `INSERT INTO coupons (
           code, discount_type, discount_value, min_order_amount,
           max_uses, max_uses_per_phone, target_scope, allowed_phones,
           expires_at, is_active
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10)
         RETURNING *`,
        [
          c.code,
          c.discount_type,
          c.discount_value,
          c.min_order_amount,
          c.max_uses,
          c.max_uses_per_phone,
          c.target_scope,
          JSON.stringify(c.allowed_phones || []),
          c.expires_at,
          c.is_active,
        ]
      );
      return { ok: true, coupon: mapCouponRow(rows[0]) };
    } catch (err) {
      if (err?.code === '23505') {
        return { ok: false, status: 409, error: 'এই কুপন কোডটি ইতোমধ্যেই রয়েছে।' };
      }
      return { ok: false, status: 500, error: 'কুপন সংরক্ষণ করা যায়নি।' };
    }
  }

  const store = getMemoryStore();
  if (!Array.isArray(store.coupons)) store.coupons = [];
  if (store.coupons.some((item) => item.code === c.code)) {
    return { ok: false, status: 409, error: 'এই কুপন কোডটি ইতোমধ্যেই রয়েছে।' };
  }
  const created = {
    id: store.seq.coupon++,
    ...c,
    used_count: 0,
    created_at: new Date().toISOString(),
  };
  store.coupons.unshift(created);
  return { ok: true, coupon: mapCouponRow(created) };
}

export async function updateCoupon(id, payload) {
  const couponId = Number(id);
  if (!Number.isInteger(couponId) || couponId <= 0) {
    return { ok: false, status: 400, error: 'অবৈধ কুপন আইডি।' };
  }
  const checked = validateCouponPayload(payload);
  if (!checked.ok) return { ok: false, status: 400, error: checked.error };
  const c = checked.clean;

  const pool = await getPostgresPool();
  if (pool) {
    try {
      const { rows } = await pool.query(
        `UPDATE coupons
         SET code = $1,
             discount_type = $2,
             discount_value = $3,
             min_order_amount = $4,
             max_uses = $5,
             max_uses_per_phone = $6,
             target_scope = $7,
             allowed_phones = $8::jsonb,
             expires_at = $9,
             is_active = $10
         WHERE id = $11
         RETURNING *`,
        [
          c.code,
          c.discount_type,
          c.discount_value,
          c.min_order_amount,
          c.max_uses,
          c.max_uses_per_phone,
          c.target_scope,
          JSON.stringify(c.allowed_phones || []),
          c.expires_at,
          c.is_active,
          couponId,
        ]
      );
      if (!rows[0]) return { ok: false, status: 404, error: 'কুপনটি পাওয়া যায়নি।' };
      return { ok: true, coupon: mapCouponRow(rows[0]) };
    } catch (err) {
      if (err?.code === '23505') {
        return { ok: false, status: 409, error: 'এই কুপন কোডটি ইতোমধ্যেই রয়েছে।' };
      }
      return { ok: false, status: 500, error: 'কুপন হালনাগাদ করা যায়নি।' };
    }
  }

  const store = getMemoryStore();
  const found = (store.coupons || []).find((item) => Number(item.id) === couponId);
  if (!found) return { ok: false, status: 404, error: 'কুপনটি পাওয়া যায়নি।' };
  if (store.coupons.some((item) => Number(item.id) !== couponId && item.code === c.code)) {
    return { ok: false, status: 409, error: 'এই কুপন কোডটি ইতোমধ্যেই রয়েছে।' };
  }
  Object.assign(found, c);
  return { ok: true, coupon: mapCouponRow(found) };
}

export async function toggleCouponActive(id, isActive) {
  const couponId = Number(id);
  if (!Number.isInteger(couponId) || couponId <= 0) {
    return { ok: false, status: 400, error: 'অবৈধ কুপন আইডি।' };
  }
  const active = Boolean(isActive);
  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      'UPDATE coupons SET is_active = $1 WHERE id = $2 RETURNING *',
      [active, couponId]
    );
    if (!rows[0]) return { ok: false, status: 404, error: 'কুপনটি পাওয়া যায়নি।' };
    return { ok: true, coupon: mapCouponRow(rows[0]) };
  }
  const store = getMemoryStore();
  const found = (store.coupons || []).find((c) => Number(c.id) === couponId);
  if (!found) return { ok: false, status: 404, error: 'কুপনটি পাওয়া যায়নি।' };
  found.is_active = active;
  return { ok: true, coupon: mapCouponRow(found) };
}

export async function deleteCoupon(id) {
  const couponId = Number(id);
  if (!Number.isInteger(couponId) || couponId <= 0) {
    return { ok: false, status: 400, error: 'অবৈধ কুপন আইডি।' };
  }
  const pool = await getPostgresPool();
  if (pool) {
    const { rowCount } = await pool.query('DELETE FROM coupons WHERE id = $1', [couponId]);
    if (!rowCount) return { ok: false, status: 404, error: 'কুপনটি পাওয়া যায়নি।' };
    return { ok: true };
  }
  const store = getMemoryStore();
  const idx = (store.coupons || []).findIndex((c) => Number(c.id) === couponId);
  if (idx === -1) return { ok: false, status: 404, error: 'কুপনটি পাওয়া যায়নি।' };
  store.coupons.splice(idx, 1);
  return { ok: true };
}

export async function validateCouponForCart(rawCode, items, rawPhone = '') {
  const code = normalizeCouponCode(rawCode);
  if (!code) {
    return { ok: false, status: 400, error: 'অনুগ্রহ করে একটি কুপন কোড লিখুন।' };
  }
  const cleanPhone = normalizeCouponPhone(rawPhone);
  if (!cleanPhone) {
    return {
      ok: false,
      status: 400,
      error: 'কুপন প্রয়োগ করতে প্রথমে সঠিক ১১ ডিজিটের মোবাইল নম্বর লিখুন।',
    };
  }
  const list = Array.isArray(items) ? items : [];
  if (list.length === 0) {
    return { ok: false, status: 400, error: 'কুপন প্রয়োগ করতে প্রথমে ব্যাগে পণ্য যোগ করুন।' };
  }

  const allProducts = await listProducts({ includeInactive: true });
  const catalogById = new Map(allProducts.map((p) => [Number(p.id), p]));
  const calc = calculateOrderTotals(list, catalogById);
  if (!calc.ok) {
    return { ok: false, status: 400, error: calc.error };
  }

  let coupon = null;
  let phoneUsedCount = 0;
  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      'SELECT * FROM coupons WHERE UPPER(code) = $1 LIMIT 1',
      [code]
    );
    coupon = rows[0] ? mapCouponRow(rows[0]) : null;
    if (coupon) {
      phoneUsedCount = await countCouponUsesByPhone(pool, coupon.code, cleanPhone);
    }
  } else {
    const store = getMemoryStore();
    coupon = (store.coupons || []).find((c) => c.code === code) || null;
    if (coupon) {
      phoneUsedCount = countCouponUsesByPhoneMemory(store, coupon.code, cleanPhone);
    }
  }

  const check = evaluateCoupon(coupon, calc.subtotal, Date.now(), {
    phone: cleanPhone,
    phoneUsedCount,
    requirePhone: true,
  });
  if (!check.ok) {
    return { ok: false, status: 400, error: check.error };
  }
  return {
    ok: true,
    coupon: {
      code: check.code,
      discount_type: check.discount_type,
      discount_value: check.discount_value,
      discount_amount: check.discount_amount,
      subtotal: calc.subtotal,
      phone: cleanPhone,
    },
  };
}

/* ===========================
   SOCIAL LINKS REPOSITORY
   =========================== */

function mapSocialLinkRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    platform: String(row.platform || 'website').toLowerCase(),
    label: String(row.label || ''),
    url: String(row.url || ''),
    icon_url: String(row.icon_url || '').trim(),
    is_active: row.is_active !== false,
    sort_order: Number.isFinite(Number(row.sort_order)) ? Math.floor(Number(row.sort_order)) : 0,
    created_at: row.created_at,
  };
}

export async function listSocialLinks({ activeOnly = false } = {}) {
  const pool = await getPostgresPool();
  if (pool) {
    const query = activeOnly
      ? `SELECT id, platform, label, url, icon_url, is_active, sort_order, created_at
         FROM social_links
         WHERE is_active = TRUE
         ORDER BY sort_order ASC, id ASC`
      : `SELECT id, platform, label, url, icon_url, is_active, sort_order, created_at
         FROM social_links
         ORDER BY sort_order ASC, id ASC`;
    const { rows } = await pool.query(query);
    return rows.map(mapSocialLinkRow);
  }

  const store = getMemoryStore();
  const list = Array.isArray(store.social_links) ? store.social_links : [];
  return list
    .filter((item) => (!activeOnly ? true : item.is_active !== false))
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0) || a.id - b.id)
    .map(mapSocialLinkRow);
}

export async function createSocialLink(payload) {
  const checked = validateSocialLinkPayload(payload);
  if (!checked.ok) {
    return { ok: false, status: 400, error: checked.error };
  }
  const c = checked.clean;
  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      `INSERT INTO social_links (platform, label, url, icon_url, is_active, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, platform, label, url, icon_url, is_active, sort_order, created_at`,
      [c.platform, c.label, c.url, c.icon_url || '', c.is_active, c.sort_order]
    );
    return { ok: true, link: mapSocialLinkRow(rows[0]) };
  }

  const store = getMemoryStore();
  if (!Array.isArray(store.social_links)) store.social_links = [];
  if (!store.seq.socialLink) store.seq.socialLink = store.social_links.length + 1;
  const link = {
    id: store.seq.socialLink++,
    ...c,
    created_at: new Date().toISOString(),
  };
  store.social_links.push(link);
  return { ok: true, link: mapSocialLinkRow(link) };
}

export async function updateSocialLink(id, payload) {
  const linkId = Number(id);
  if (!Number.isInteger(linkId) || linkId <= 0) {
    return { ok: false, status: 400, error: 'অবৈধ সোশ্যাল লিংক আইডি।' };
  }
  const checked = validateSocialLinkPayload(payload);
  if (!checked.ok) {
    return { ok: false, status: 400, error: checked.error };
  }
  const c = checked.clean;
  const pool = await getPostgresPool();
  if (pool) {
    const existingRes = await pool.query('SELECT icon_url FROM social_links WHERE id = $1 LIMIT 1', [linkId]);
    if (!existingRes.rows[0]) return { ok: false, status: 404, error: 'সোশ্যাল লিংকটি পাওয়া যায়নি।' };
    const prevIconUrl = String(existingRes.rows[0].icon_url || '').trim();
    const { rows } = await pool.query(
      `UPDATE social_links
       SET platform = $1, label = $2, url = $3, icon_url = $4, is_active = $5, sort_order = $6
       WHERE id = $7
       RETURNING id, platform, label, url, icon_url, is_active, sort_order, created_at`,
      [c.platform, c.label, c.url, c.icon_url || '', c.is_active, c.sort_order, linkId]
    );
    if (!rows[0]) return { ok: false, status: 404, error: 'সোশ্যাল লিংকটি পাওয়া যায়নি।' };
    if (prevIconUrl && prevIconUrl !== String(c.icon_url || '').trim()) {
      await cleanupUnusedGitHubImages([prevIconUrl], { reason: 'social-icon-replaced' });
    }
    return { ok: true, link: mapSocialLinkRow(rows[0]) };
  }

  const store = getMemoryStore();
  const found = (store.social_links || []).find((item) => Number(item.id) === linkId);
  if (!found) return { ok: false, status: 404, error: 'সোশ্যাল লিংকটি পাওয়া যায়নি।' };
  const prevIconUrl = String(found.icon_url || '').trim();
  Object.assign(found, c);
  if (prevIconUrl && prevIconUrl !== String(c.icon_url || '').trim()) {
    await cleanupUnusedGitHubImages([prevIconUrl], { reason: 'social-icon-replaced' });
  }
  return { ok: true, link: mapSocialLinkRow(found) };
}

export async function deleteSocialLink(id) {
  const linkId = Number(id);
  if (!Number.isInteger(linkId) || linkId <= 0) {
    return { ok: false, status: 400, error: 'অবৈধ সোশ্যাল লিংক আইডি।' };
  }
  const pool = await getPostgresPool();
  if (pool) {
    const existingRes = await pool.query('SELECT icon_url FROM social_links WHERE id = $1 LIMIT 1', [linkId]);
    if (!existingRes.rows[0]) return { ok: false, status: 404, error: 'সোশ্যাল লিংকটি পাওয়া যায়নি।' };
    const oldIconUrl = existingRes.rows[0].icon_url;
    const { rowCount } = await pool.query('DELETE FROM social_links WHERE id = $1', [linkId]);
    if (!rowCount) return { ok: false, status: 404, error: 'সোশ্যাল লিংকটি পাওয়া যায়নি।' };
    await cleanupUnusedGitHubImages([oldIconUrl], { reason: 'social-link-deleted' });
    return { ok: true };
  }

  const store = getMemoryStore();
  const links = store.social_links || [];
  const target = links.find((item) => Number(item.id) === linkId);
  if (!target) {
    return { ok: false, status: 404, error: 'সোশ্যাল লিংকটি পাওয়া যায়নি।' };
  }
  const oldIconUrl = target.icon_url;
  store.social_links = links.filter((item) => Number(item.id) !== linkId);
  await cleanupUnusedGitHubImages([oldIconUrl], { reason: 'social-link-deleted' });
  return { ok: true };
}

/* ===========================
   FEATURED REVIEWS (TESTIMONIALS)
   =========================== */

export async function listFeaturedReviews(limit = 12) {
  const safeLimit = Math.max(1, Math.min(30, Math.floor(Number(limit) || 12)));
  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      `SELECT
         r.id, r.product_id, r.reviewer_name, r.rating, r.comment, r.created_at,
         p.name AS product_name, p.image_url AS product_image_url, p.price AS product_price,
         c.name AS category_name
       FROM product_reviews r
       INNER JOIN products p ON p.id = r.product_id AND p.is_active = TRUE
       LEFT JOIN categories c ON c.id = p.category_id
       ORDER BY r.rating DESC, r.created_at DESC, r.id DESC
       LIMIT $1`,
      [safeLimit]
    );
    return rows.map((row) => ({
      id: Number(row.id),
      product_id: Number(row.product_id),
      reviewer_name: String(row.reviewer_name || ''),
      rating: Math.max(1, Math.min(5, Math.floor(Number(row.rating) || 5))),
      comment: String(row.comment || ''),
      created_at: row.created_at,
      product_name: String(row.product_name || ''),
      product_image_url: String(row.product_image_url || ''),
      product_price: roundMoney(Number(row.product_price) || 0),
      category_name: String(row.category_name || ''),
    }));
  }

  const store = getMemoryStore();
  const activeProducts = new Map(
    store.products
      .filter((p) => p.is_active !== false)
      .map((p) => [Number(p.id), enrichMemoryProduct(store, p)])
  );
  return (store.product_reviews || [])
    .filter((r) => activeProducts.has(Number(r.product_id)))
    .sort((a, b) => {
      if (Number(b.rating) !== Number(a.rating)) return Number(b.rating) - Number(a.rating);
      return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    })
    .slice(0, safeLimit)
    .map((r) => {
      const p = activeProducts.get(Number(r.product_id));
      return {
        id: Number(r.id),
        product_id: Number(r.product_id),
        reviewer_name: String(r.reviewer_name || ''),
        rating: Math.max(1, Math.min(5, Math.floor(Number(r.rating) || 5))),
        comment: String(r.comment || ''),
        created_at: r.created_at,
        product_name: String(p?.name || ''),
        product_image_url: String(p?.image_url || ''),
        product_price: roundMoney(Number(p?.price) || 0),
        category_name: String(p?.category_name || ''),
      };
    });
}

/* ===========================
   GITHUB IMAGES CONFIG REPOSITORY
   =========================== */

const DEFAULT_GITHUB_IMAGE_CONFIG = {
  github_image_token: '',
  github_image_repo: '',
  github_image_branch: 'main',
  webp_quality: 92,
  max_image_width: 1600,
  updated_at: null,
};

function sanitizeGitHubImageConfigRow(row, { includeToken = false } = {}) {
  const src = row || DEFAULT_GITHUB_IMAGE_CONFIG;
  const rawToken = String(src.github_image_token || '').trim();
  const repo = String(src.github_image_repo || '').trim();
  const branch = String(src.github_image_branch || 'main').trim() || 'main';
  const webpQuality = Math.min(100, Math.max(75, Math.round(Number(src.webp_quality) || 92)));
  const maxWidth = Math.min(4000, Math.max(600, Math.round(Number(src.max_image_width) || 1600)));

  const base = {
    configured: Boolean(rawToken && repo),
    has_token: Boolean(rawToken),
    token_masked: maskGitHubToken(rawToken),
    github_image_repo: repo,
    github_image_branch: branch,
    webp_quality: webpQuality,
    max_image_width: maxWidth,
    updated_at: src.updated_at || null,
  };

  if (includeToken) {
    return {
      ...base,
      github_image_token: rawToken,
    };
  }
  return base;
}

export async function getGitHubImageConfig({ includeToken = false } = {}) {
  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      `SELECT github_image_token, github_image_repo, github_image_branch,
              webp_quality, max_image_width, updated_at
       FROM github_images_config
       WHERE id = 1
       LIMIT 1`
    );
    return sanitizeGitHubImageConfigRow(rows[0] || DEFAULT_GITHUB_IMAGE_CONFIG, { includeToken });
  }

  const store = getMemoryStore();
  return sanitizeGitHubImageConfigRow(
    store.github_images_config || DEFAULT_GITHUB_IMAGE_CONFIG,
    { includeToken }
  );
}

export async function updateGitHubImageConfig(payload) {
  const current = await getGitHubImageConfig({ includeToken: true });
  const check = validateGitHubImageConfigPayload(payload, {
    hasExistingToken: current.has_token,
  });
  if (!check.ok) {
    return { ok: false, status: 400, error: check.error };
  }

  const nextToken = check.clean.github_image_token || current.github_image_token;
  const nextRepo = check.clean.github_image_repo;
  const nextBranch = check.clean.github_image_branch;
  const nextQuality = check.clean.webp_quality;
  const nextMaxWidth = check.clean.max_image_width;

  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      `INSERT INTO github_images_config (
         id, github_image_token, github_image_repo, github_image_branch,
         webp_quality, max_image_width, updated_at
       )
       VALUES (1, $1, $2, $3, $4, $5, NOW())
       ON CONFLICT (id) DO UPDATE SET
         github_image_token = EXCLUDED.github_image_token,
         github_image_repo = EXCLUDED.github_image_repo,
         github_image_branch = EXCLUDED.github_image_branch,
         webp_quality = EXCLUDED.webp_quality,
         max_image_width = EXCLUDED.max_image_width,
         updated_at = NOW()
       RETURNING github_image_token, github_image_repo, github_image_branch,
                 webp_quality, max_image_width, updated_at`,
      [nextToken, nextRepo, nextBranch, nextQuality, nextMaxWidth]
    );
    return {
      ok: true,
      config: sanitizeGitHubImageConfigRow(rows[0], { includeToken: false }),
    };
  }

  const store = getMemoryStore();
  store.github_images_config = {
    id: 1,
    github_image_token: nextToken,
    github_image_repo: nextRepo,
    github_image_branch: nextBranch,
    webp_quality: nextQuality,
    max_image_width: nextMaxWidth,
    updated_at: new Date().toISOString(),
  };
  return {
    ok: true,
    config: sanitizeGitHubImageConfigRow(store.github_images_config, { includeToken: false }),
  };
}

export async function isImageUrlReferencedInDb(url) {
  const cleanUrl = String(url || '').trim();
  if (!cleanUrl) return false;

  const pool = await getPostgresPool();
  if (pool) {
    const { rows } = await pool.query(
      `SELECT (
        EXISTS(SELECT 1 FROM settings WHERE logo_url = $1 OR favicon_url = $1 OR social_preview_url = $1)
        OR EXISTS(SELECT 1 FROM categories WHERE logo_url = $1)
        OR EXISTS(SELECT 1 FROM subcategories WHERE logo_url = $1)
        OR EXISTS(SELECT 1 FROM products WHERE image_url = $1)
        OR EXISTS(SELECT 1 FROM hero_slides WHERE image_url = $1)
        OR EXISTS(SELECT 1 FROM social_links WHERE icon_url = $1)
      ) AS in_use`,
      [cleanUrl]
    );
    return Boolean(rows[0]?.in_use);
  }

  const store = getMemoryStore();
  const s = store.settings || {};
  if (s.logo_url === cleanUrl || s.favicon_url === cleanUrl || s.social_preview_url === cleanUrl) {
    return true;
  }
  if ((store.categories || []).some((c) => c.logo_url === cleanUrl)) return true;
  if ((store.subcategories || []).some((c) => c.logo_url === cleanUrl)) return true;
  if ((store.products || []).some((p) => p.image_url === cleanUrl)) return true;
  if ((store.hero_slides || []).some((h) => h.image_url === cleanUrl)) return true;
  if ((store.social_links || []).some((l) => l.icon_url === cleanUrl)) return true;
  return false;
}

export async function cleanupUnusedGitHubImages(candidateUrls = [], { reason = 'cleanup' } = {}) {
  const list = Array.isArray(candidateUrls) ? candidateUrls : [candidateUrls];
  const uniqueUrls = [...new Set(list.map((u) => String(u || '').trim()).filter(Boolean))];
  if (uniqueUrls.length === 0) {
    return { deleted: [], skipped: [], errors: [] };
  }

  let config;
  try {
    config = await getGitHubImageConfig({ includeToken: true });
  } catch {
    return { deleted: [], skipped: uniqueUrls, errors: [] };
  }

  if (!config?.configured || !config?.github_image_token || !config?.github_image_repo) {
    return { deleted: [], skipped: uniqueUrls, errors: [] };
  }

  const deleted = [];
  const skipped = [];
  const errors = [];

  for (const url of uniqueUrls) {
    const parsed = parseJsdelivrGitHubPath(url, config.github_image_repo);
    if (!parsed) {
      skipped.push(url);
      continue;
    }

    try {
      const stillReferenced = await isImageUrlReferencedInDb(url);
      if (stillReferenced) {
        skipped.push(url);
        continue;
      }

      const res = await deleteImageFromGitHub({
        config,
        imageUrl: url,
        repoPath: parsed.path,
        reason,
      });
      if (res?.deleted) {
        deleted.push(res.path || parsed.path);
      } else if (res?.alreadyMissing || res?.skipped) {
        skipped.push(url);
      } else if (res?.error) {
        errors.push({ url, error: res.error });
      }
    } catch (err) {
      errors.push({ url, error: err?.message || 'GitHub image cleanup failed' });
    }
  }

  return { deleted, skipped, errors };
}


