import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOrdersCsv,
  buildReferralsCsv,
  buildSalesChartData,
  calculateOrderTotals,
  calculateReferralLedger,
  calculateReviewSummary,
  cartReducer,
  computeCategoryShelfLayout,
  computePayoutDeduction,
  escapeCsvCell,
  evaluateCoupon,
  filterAndSortProducts,
  filterProductsByPriceRange,
  formatBanglaRating,
  formatCurrency,
  formatWhatsAppUrl,
  generateAutoSku,
  getCartSummary,
  getDiscountPercent,
  getFlashSaleTimeLeft,
  getLowStockProducts,
  getOrderStatusStockAction,
  groupReviewsByProduct,
  ALL_CATEGORIES_SLUG,
  isSafeFlashSaleUrl,
  isSafeImageUrl,
  isSafeSocialUrl,
  isSystemAllCategory,
  isValidBangladeshiPhone,
  makeCategorySlug,
  makeProductSlug,
  makeSubcategorySlug,
  maskCustomerName,
  normalizeCouponPhone,
  normalizeOrderNumber,
  normalizeReferralNumber,
  normalizeSocialUrl,
  parseAllowedPhones,
  parsePriceFilterInput,
  resolveDeliveryCharge,
  sortCategoriesWithAllFirst,
  toBanglaDigits,
  applyReferralRatePlaceholder,
  computeReferralPercent,
  formatReferralPercent,
  isSafeMarqueeUrl,
  validateOffersGuidePayload,
  validateAsciiSlugInput,
  validateCheckoutPayload,
  validateCheckoutPriceSync,
  validateCouponPayload,
  validateFlashSalePayload,
  validateOrderTrackPayload,
  validateReferralCheckPayload,
  validateReviewPayload,
  validateSocialLinkPayload,
} from './commerce';
import {
  ADMIN_SESSION_COOKIE,
  SESSION_TTL_DAYS,
  authenticateAdminRequest,
  hashPassword,
  isSessionSecretConfigured,
  signAdminToken,
  verifyAdminToken,
  verifyPassword,
} from './auth';
import { checkRateLimit, getClientIp, resetRateLimit } from './rateLimit';

test('toBanglaDigits and formatCurrency format BDT Taka cleanly', () => {
  assert.equal(toBanglaDigits(12345), '১২৩৪৫');
  assert.equal(formatCurrency(2450), '৳২,৪৫০');
  assert.equal(formatCurrency(125.5), '৳১২৫.৫০');
  assert.equal(formatCurrency(0), '৳০');
});

test('makeCategorySlug, makeSubcategorySlug, validateAsciiSlugInput, generateAutoSku, and makeProductSlug enforce ASCII slugs and auto SKU', () => {
  assert.equal(makeCategorySlug('Table Lamps'), 'table-lamps');
  assert.equal(makeCategorySlug('লাইটিং', 3), 'cat-3');
  assert.match(makeCategorySlug('লাইটিং'), /^cat-[a-z0-9]+$/);
  assert.equal(makeSubcategorySlug('লাইটিং', 4), 'sub-4');

  assert.equal(validateAsciiSlugInput('  Korean Lighting  ').slug, 'korean-lighting');
  assert.equal(validateAsciiSlugInput('').empty, true);
  assert.equal(validateAsciiSlugInput('লাইটিং').ok, false);
  assert.equal(validateAsciiSlugInput('a').ok, false);

  const sku1 = generateAutoSku('PB');
  const sku2 = generateAutoSku('PB');
  assert.match(sku1, /^PB-[A-Z0-9]{6}$/);
  assert.match(sku2, /^PB-[A-Z0-9]{6}$/);

  assert.equal(
    makeProductSlug({
      slug: '',
      english_name: 'Travertine Table Lamp',
      name: 'ট্রাভার্টিন ল্যাম্প',
      sku: 'PB-LGT-01',
    }),
    'travertine-table-lamp'
  );
  assert.equal(
    makeProductSlug({
      slug: 'custom-lamp-slug',
      english_name: 'Something Else',
      name: 'ল্যাম্প',
      sku: 'PB-999',
    }),
    'custom-lamp-slug'
  );
  assert.equal(
    makeProductSlug({
      slug: '',
      english_name: '',
      name: 'সিরামিক ফুলদানি',
      sku: 'PB-7K4M92',
    }),
    'pb-7k4m92'
  );
});

test('isSafeImageUrl allows relative studio images and https URLs, blocks unsafe schemes', () => {
  assert.equal(isSafeImageUrl('/images/travertine-lamp.jpg'), true);
  assert.equal(isSafeImageUrl('https://cdn.example.com/lamp.jpg'), true);
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeImageUrl('/images/../secret.txt'), false);
});

test('cartReducer adds, clamps to stock, migrates legacy hydrated items, computes summary, and clears', () => {
  const lamp = {
    id: 1,
    name: 'ট্রাভার্টিন ল্যাম্প',
    sku: 'PB-LGT-01',
    price: 2450,
    stock: 2,
    image_url: '/images/travertine-lamp.jpg',
    category_name: 'লাইটিং',
  };

  let cart = cartReducer([], { type: 'ADD', product: lamp, quantity: 1 });
  cart = cartReducer(cart, { type: 'ADD', product: lamp, quantity: 5 });
  assert.equal(cart[0].quantity, 2);

  const summary = getCartSummary(cart);
  assert.equal(summary.itemCount, 2);
  assert.equal(summary.total, 4900);

  // Legacy localStorage item shape seamlessly upgrades to price/stock
  const migrated = cartReducer([], {
    type: 'HYDRATE',
    items: [
      {
        id: 2,
        name: 'সিরামিক ফুলদানি',
        sku: 'PB-CER-02',
        price_cents: 125000,
        stock_quantity: 5,
        quantity: 2,
      },
    ],
  });
  assert.equal(migrated[0].price, 1250);
  assert.equal(migrated[0].stock, 5);
  assert.equal(getCartSummary(migrated).total, 2500);

  cart = cartReducer(cart, { type: 'SET_QTY', id: 1, quantity: 0 });
  assert.equal(cart.length, 0);
});

test('filterAndSortProducts filters by category, subcategory, search query, and sorts', () => {
  const sample = [
    {
      id: 1,
      category_id: 1,
      subcategory_id: 10,
      name: 'ট্রাভার্টিন ডোম টেবিল ল্যাম্প',
      sku: 'PB-LGT-01',
      description: 'পাথরের বেস',
      category_name: 'লাইটিং',
      subcategory_name: 'টেবিল ল্যাম্প',
      price: 2450,
      is_featured: true,
      is_active: true,
    },
    {
      id: 2,
      category_id: 2,
      subcategory_id: 20,
      name: 'ফ্লুটেড সিরামিক ফুলদানি',
      sku: 'PB-CER-02',
      description: 'হাতে তৈরি',
      category_name: 'সিরামিক',
      subcategory_name: 'ফুলদানি',
      price: 1250,
      is_featured: false,
      is_active: true,
    },
  ];

  assert.equal(filterAndSortProducts(sample, { categoryId: 1 }).length, 1);
  assert.equal(filterAndSortProducts(sample, { subcategoryId: 20 }).length, 1);
  assert.equal(filterAndSortProducts(sample, { search: 'ফুলদানি' })[0].id, 2);

  const asc = filterAndSortProducts(sample, { sort: 'price_asc' });
  assert.equal(asc[0].id, 2);
});

test('validateCheckoutPayload enforces BD 11-digit 01 phone numbers and allows single-word address', () => {
  assert.equal(isValidBangladeshiPhone('01711234567'), true);
  assert.equal(isValidBangladeshiPhone('০১৭১১-২৩৪৫৬৭'), true);
  assert.equal(isValidBangladeshiPhone('01911 223 344'), true);
  assert.equal(isValidBangladeshiPhone('0171123456'), false);
  assert.equal(isValidBangladeshiPhone('017112345678'), false);
  assert.equal(isValidBangladeshiPhone('02711234567'), false);
  assert.equal(isValidBangladeshiPhone(''), false);

  const invalid = validateCheckoutPayload({
    customer_name: 'ক',
    customer_phone: '02711234567',
    delivery_address: '   ',
    referral_number: '0171123',
    items: [],
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.customer_name);
  assert.ok(invalid.errors.customer_phone);
  assert.ok(invalid.errors.delivery_address);
  assert.ok(invalid.errors.referral_number);
  assert.ok(invalid.errors.items);

  const singleWordAddress = validateCheckoutPayload({
    customer_name: 'নাদিয়া রহমান',
    customer_phone: '০১৭১১-২৩৪৫৬৭',
    delivery_address: 'ঢাকা',
    order_notes: 'কল দিয়ে দেবেন',
    referral_number: '০১৯১১-২২৩৩৪৪',
    items: [{ product_id: 1, quantity: 1 }],
  });
  assert.equal(singleWordAddress.valid, true);
  assert.equal(singleWordAddress.clean.delivery_address, 'ঢাকা');
  assert.equal(singleWordAddress.clean.referral_number, '01911223344');

  const noReferral = validateCheckoutPayload({
    customer_name: 'নাদিয়া রহমান',
    customer_phone: '01711234567',
    delivery_address: 'মিরপুর',
    referral_number: '',
    items: [{ product_id: 1, quantity: 1 }],
  });
  assert.equal(noReferral.valid, true);

  const samePhoneRef = validateCheckoutPayload({
    customer_name: 'নাদিয়া রহমান',
    customer_phone: '০১৭১১-২৩৪৫৬৭',
    delivery_address: 'মিরপুর',
    referral_number: '01711234567',
    items: [{ product_id: 1, quantity: 1 }],
  });
  assert.equal(samePhoneRef.valid, false);
  assert.ok(samePhoneRef.errors.referral_number);
});

test('calculateOrderTotals ignores client price and checks stock', () => {
  const catalog = new Map([
    [1, { id: 1, name: 'ল্যাম্প', price: 2450, stock: 2, is_active: true }],
  ]);
  const ok = calculateOrderTotals([{ product_id: 1, quantity: 2, price: 1 }], catalog);
  assert.equal(ok.ok, true);
  assert.equal(ok.subtotal, 4900);

  const over = calculateOrderTotals([{ product_id: 1, quantity: 4 }], catalog);
  assert.equal(over.ok, false);
});

test('normalizeReferralNumber merges Bangla and formatted ASCII numbers', () => {
  assert.equal(normalizeReferralNumber('০১৭১১-১২৩৪৫৬'), '01711123456');
  assert.equal(normalizeReferralNumber('01711 123 456'), '01711123456');
  assert.equal(normalizeReferralNumber(''), '');
});

test('computePayoutDeduction deducts proportional order value and clamps cleanly', () => {
  // Rule: ৳100 order -> ৳20 commission (20%). Paying ৳100 commission deducts ৳500 order value.
  assert.equal(computePayoutDeduction(100, 1000, 100, 20), 500);
  // Clamps to remaining order value
  assert.equal(computePayoutDeduction(500, 1000, 100, 20), 1000);
  // Zero commission rule deducts 0
  assert.equal(computePayoutDeduction(100, 1000, 100, 0), 0);
});

test('calculateReferralLedger excludes delivery charge & cancelled orders, calculates commission ONLY on delivered orders, and tracks pending/delivered counts', () => {
  const orders = [
    {
      id: 1,
      order_number: 'PB-1001',
      customer_name: 'করিমা',
      status: 'confirmed',
      subtotal: 1000,
      delivery_charge: 60,
      total: 1060,
      referral_number: '০১৭১১-১২৩৪৫৬',
      created_at: '2026-12-01T10:00:00Z',
    },
    {
      id: 2,
      order_number: 'PB-1002',
      customer_name: 'রহিম',
      status: 'delivered',
      subtotal: 1500,
      delivery_charge: 0,
      total: 1500,
      referral_number: '01711123456',
      created_at: '2026-12-02T10:00:00Z',
    },
    {
      id: 3,
      order_number: 'PB-1003',
      customer_name: 'বাতিল ক্রেতা',
      status: 'cancelled',
      subtotal: 1000,
      delivery_charge: 0,
      total: 1000,
      referral_number: '01711123456',
      created_at: '2026-12-03T10:00:00Z',
    },
    {
      id: 4,
      order_number: 'PB-1004',
      customer_name: 'নাসরিন',
      status: 'pending',
      subtotal: 800,
      delivery_charge: 60,
      total: 860,
      referral_number: '01711123456',
      created_at: '2026-12-03T12:00:00Z',
    },
  ];
  const payouts = [
    {
      id: 1,
      referral_number: '01711123456',
      amount: 100, // ৳100 commission paid
      deducted_order_value: 500, // ৳500 order value deducted
      payment_method: 'বিকাশ',
      note: 'প্রথম পেমেন্ট',
      created_at: '2026-12-04T10:00:00Z',
    },
  ];

  // Rule: ৳100 -> ৳20. Only delivered order (৳1,500) counts toward commission.
  // Pending/confirmed orders (2 orders) are tracked in pending_order_count & listed in orders.
  const { rows, totals } = calculateReferralLedger(orders, payouts, 100, 20);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].referral_number, '01711123456');
  assert.equal(rows[0].order_count, 3);
  assert.equal(rows[0].pending_order_count, 2);
  assert.equal(rows[0].delivered_order_count, 1);
  assert.equal(rows[0].orders.length, 3);
  assert.equal(rows[0].gross_order_value, 1500);
  assert.equal(rows[0].remaining_order_value, 1000);
  assert.equal(rows[0].payable_commission, 200);
  assert.equal(rows[0].paid_commission, 100);
  assert.equal(totals.totalReferralOrders, 3);
  assert.equal(totals.totalPendingOrders, 2);
  assert.equal(totals.totalDeliveredOrders, 1);
  assert.equal(totals.totalPayableCommission, 200);
  assert.equal(totals.totalPaidCommission, 100);
});

test('password hashing, strict env session secret (no fallback), 15-day TTL, and cookie auth', () => {
  const hash = hashPassword('paikari-2026');
  assert.equal(verifyPassword('paikari-2026', hash), true);
  assert.equal(verifyPassword('wrong', hash), false);

  const prevSecret = process.env.ADMIN_SESSION_SECRET;
  try {
    delete process.env.ADMIN_SESSION_SECRET;
    assert.equal(isSessionSecretConfigured(), false);
    assert.throws(() => signAdminToken({ id: 1, name: 'অ্যাডমিন', username: 'admin' }));

    process.env.ADMIN_SESSION_SECRET = 'short';
    assert.equal(isSessionSecretConfigured(), false);
    assert.throws(() => signAdminToken({ id: 1, name: 'অ্যাডমিন', username: 'admin' }));

    process.env.ADMIN_SESSION_SECRET = 'test-env-session-secret-key-2026';
    assert.equal(isSessionSecretConfigured(), true);
    assert.equal(SESSION_TTL_DAYS, 15);

    const now = Date.now();
    const token = signAdminToken({ id: 1, name: 'অ্যাডমিন', username: 'admin' }, now);
    assert.equal(verifyAdminToken(token, now + 1000)?.username, 'admin');
    // Still valid after 14 days
    assert.equal(verifyAdminToken(token, now + 1000 * 60 * 60 * 24 * 14)?.username, 'admin');
    // Expired after 15 days + 1s
    assert.equal(verifyAdminToken(token, now + 1000 * 60 * 60 * 24 * 15 + 1000), null);

    // Unconfigured secret cannot verify existing token
    delete process.env.ADMIN_SESSION_SECRET;
    assert.equal(verifyAdminToken(token, now + 1000), null);

    process.env.ADMIN_SESSION_SECRET = 'test-env-session-secret-key-2026';

    // Cookie auth works on GET
    const getReq = new Request('http://localhost:3000/api/admin/overview', {
      method: 'GET',
      headers: { cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}` },
    });
    assert.equal(authenticateAdminRequest(getReq)?.username, 'admin');

    // Cookie auth requires CSRF header or same-origin Origin on POST
    const unsafePostReq = new Request('http://localhost:3000/api/admin/products', {
      method: 'POST',
      headers: { cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}` },
    });
    assert.equal(authenticateAdminRequest(unsafePostReq), null);

    const safePostReq = new Request('http://localhost:3000/api/admin/products', {
      method: 'POST',
      headers: {
        cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`,
        'x-requested-with': 'XMLHttpRequest',
      },
    });
    assert.equal(authenticateAdminRequest(safePostReq)?.username, 'admin');

    // Bearer auth also works
    const bearerReq = new Request('http://localhost:3000/api/admin/products', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(authenticateAdminRequest(bearerReq)?.username, 'admin');
  } finally {
    if (prevSecret === undefined) {
      delete process.env.ADMIN_SESSION_SECRET;
    } else {
      process.env.ADMIN_SESSION_SECRET = prevSecret;
    }
  }
});

test('validateReviewPayload enforces name, 1..5 integer rating, and comment length', () => {
  const invalid = validateReviewPayload({
    reviewer_name: 'ক',
    rating: 6,
    comment: 'ভাল',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.reviewer_name);
  assert.ok(invalid.errors.rating);
  assert.ok(invalid.errors.comment);

  const floatRating = validateReviewPayload({
    reviewer_name: 'সাদিয়া',
    rating: 4.5,
    comment: 'খুব ভালো মানের পণ্য',
  });
  assert.equal(floatRating.valid, false);
  assert.ok(floatRating.errors.rating);

  const valid = validateReviewPayload({
    reviewer_name: '  রাফি\u0000 ইসলাম  ',
    rating: 5,
    comment: '  পণ্যটির মান অসাধারণ, দ্রুত ডেলিভারি পেয়েছি।  ',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.clean.reviewer_name, 'রাফি ইসলাম');
  assert.equal(valid.clean.rating, 5);
  assert.equal(valid.clean.comment, 'পণ্যটির মান অসাধারণ, দ্রুত ডেলিভারি পেয়েছি।');
});

test('calculateReviewSummary computes average rating and 5-to-1 distribution', () => {
  const empty = calculateReviewSummary([]);
  assert.equal(empty.count, 0);
  assert.equal(empty.average, 0);
  assert.equal(empty.distribution.length, 5);
  assert.equal(formatBanglaRating(empty.average), '০.০');

  const summary = calculateReviewSummary([
    { rating: 5 },
    { rating: 5 },
    { rating: 4 },
    { rating: 3 },
  ]);
  assert.equal(summary.count, 4);
  assert.equal(summary.average, 4.3);
  assert.equal(formatBanglaRating(summary.average), '৪.৩');
  assert.equal(summary.distribution[0].star, 5);
  assert.equal(summary.distribution[0].count, 2);
  assert.equal(summary.distribution[0].percent, 50);
  assert.equal(summary.distribution[4].star, 1);
  assert.equal(summary.distribution[4].count, 0);
});

test('groupReviewsByProduct includes ONLY products with at least one review', () => {
  const productsById = new Map([
    [1, { id: 1, name: 'টেবিল ল্যাম্প', sku: 'PB-1', image_url: '', category_name: 'লাইটিং' }],
    [2, { id: 2, name: 'সিরামিক ফুলদানি', sku: 'PB-2', image_url: '', category_name: 'সিরামিক' }],
    [3, { id: 3, name: 'অরিভিউকৃত পণ্য', sku: 'PB-3', image_url: '', category_name: 'অন্যান্য' }],
  ]);

  const reviews = [
    {
      id: 10,
      product_id: 1,
      reviewer_name: 'তানভীর',
      rating: 5,
      comment: 'খুব সুন্দর ডিজাইন!',
      created_at: '2026-12-10T10:00:00Z',
    },
    {
      id: 11,
      product_id: 1,
      reviewer_name: 'নাদিয়া',
      rating: 4,
      comment: 'মান ভালো, প্যাকেজিং আরও ভালো হতে পারত।',
      created_at: '2026-12-12T10:00:00Z',
    },
    {
      id: 12,
      product_id: 2,
      reviewer_name: 'করিম',
      rating: 3,
      comment: 'দামের তুলনায় মোটামুটি ভালো।',
      created_at: '2026-12-15T10:00:00Z',
    },
  ];

  const { groups, totals } = groupReviewsByProduct(reviews, productsById);
  // Product #3 has 0 reviews and MUST NOT be included
  assert.equal(groups.length, 2);
  assert.equal(groups.some((g) => g.product_id === 3), false);
  // Sorted by latestReviewAt DESC so Product #2 appears first
  assert.equal(groups[0].product_id, 2);
  assert.equal(groups[0].review_count, 1);
  assert.equal(groups[1].product_id, 1);
  assert.equal(groups[1].review_count, 2);
  assert.equal(groups[1].average_rating, 4.5);
  assert.equal(groups[1].reviews[0].id, 11);
  assert.equal(totals.totalReviews, 3);
  assert.equal(totals.reviewedProductsCount, 2);
  assert.equal(totals.overallAverage, 4);
});

test('normalizeOrderNumber and validateOrderTrackPayload handle Bangla BD phone-only tracking', () => {
  assert.equal(normalizeOrderNumber('#pb-1005'), 'PB-1005');
  assert.equal(normalizeOrderNumber('১০০৫'), 'PB-1005');

  assert.equal(validateOrderTrackPayload({ customer_phone: '123' }).valid, false);
  assert.equal(validateOrderTrackPayload({ customer_phone: '02711234567' }).valid, false);
  assert.equal(validateOrderTrackPayload({ customer_phone: '0171123456' }).valid, false);
  assert.equal(validateOrderTrackPayload({ customer_phone: '017112345678' }).valid, false);

  const valid = validateOrderTrackPayload({
    customer_phone: '০১৭১১-১২৩৪৫৬',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.clean.phone_digits, '01711123456');
});

test('validateReferralCheckPayload and maskCustomerName preserve privacy', () => {
  assert.equal(validateReferralCheckPayload({ referral_number: '123' }).valid, false);
  assert.equal(validateReferralCheckPayload({ referral_number: '02711234567' }).valid, false);
  assert.equal(validateReferralCheckPayload({ referral_number: '0171123456' }).valid, false);
  const ok = validateReferralCheckPayload({ referral_number: '০১৯১১-২২৩৩৪৪' });
  assert.equal(ok.valid, true);
  assert.equal(ok.clean.referral_number, '01911223344');

  assert.equal(maskCustomerName('রাকিবুল হাসান'), 'রা***');
  assert.equal(maskCustomerName('ক'), 'ক***');
  assert.equal(maskCustomerName(''), 'গ্রাহক');
});

test('getLowStockProducts returns only active products at or below threshold sorted lowest first', () => {
  const prods = [
    { id: 1, name: 'বেশি স্টক', stock: 20, is_active: true },
    { id: 2, name: 'কম স্টক', stock: 3, is_active: true },
    { id: 3, name: 'স্টক শেষ', stock: 0, is_active: true },
    { id: 4, name: 'নিষ্ক্রিয় কম স্টক', stock: 1, is_active: false },
  ];
  const low = getLowStockProducts(prods, 5);
  assert.deepEqual(
    low.map((p) => p.id),
    [3, 2]
  );
});

test('buildSalesChartData filters orders by date window and excludes cancelled orders', () => {
  const now = Date.UTC(2026, 11, 20, 12, 0, 0);
  const day = 86_400_000;
  const orders = [
    { total: 1000, status: 'delivered', created_at: new Date(now - 1 * day).toISOString() },
    { total: 500, status: 'pending', created_at: new Date(now - 1 * day).toISOString() },
    { total: 9999, status: 'cancelled', created_at: new Date(now - 1 * day).toISOString() },
    { total: 2000, status: 'confirmed', created_at: new Date(now - 15 * day).toISOString() },
    { total: 3000, status: 'delivered', created_at: new Date(now - 120 * day).toISOString() },
  ];

  const d7 = buildSalesChartData(orders, '7d', now);
  assert.equal(d7.revenue, 1500);
  assert.equal(d7.orderCount, 2);
  assert.equal(d7.cancelledCount, 1);
  assert.equal(d7.avgOrderValue, 750);
  assert.equal(d7.series.length, 7);

  const d30 = buildSalesChartData(orders, '30d', now);
  assert.equal(d30.revenue, 3500);
  assert.equal(d30.orderCount, 3);
  assert.equal(d30.series.length, 6);

  const all = buildSalesChartData(orders, 'all', now);
  assert.equal(all.revenue, 6500);
  assert.equal(all.orderCount, 4);
});

test('escapeCsvCell, buildOrdersCsv, and buildReferralsCsv neutralize formula injection and add BOM', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('+01711123456'), "'+01711123456");
  assert.equal(escapeCsvCell('ঢাকা, "ধানমন্ডি"'), '"ঢাকা, ""ধানমন্ডি"""');

  const ordersCsv = buildOrdersCsv([
    {
      order_number: 'PB-1001',
      created_at: '2026-12-20T00:00:00Z',
      customer_name: '=HACK',
      customer_phone: '01711123456',
      delivery_address: 'ঢাকা',
      status: 'pending',
      referral_number: '',
      subtotal: 1000,
      delivery_charge: 60,
      total: 1060,
      items: [{ product_name: 'ল্যাম্প', quantity: 2 }],
      order_notes: '',
    },
  ]);
  assert.ok(ordersCsv.startsWith('\uFEFF'));
  assert.ok(ordersCsv.includes("'=HACK"));
  assert.ok(ordersCsv.includes('ল্যাম্প x2'));

  const refCsv = buildReferralsCsv([
    {
      referral_number: '01711123456',
      order_count: 2,
      gross_order_value: 1500,
      deducted_order_value: 500,
      remaining_order_value: 1000,
      payable_commission: 200,
      paid_commission: 100,
      payouts: [{ amount: 100, payment_method: 'বিকাশ', created_at: '2026-12-19T00:00:00Z' }],
    },
  ]);
  assert.ok(refCsv.startsWith('\uFEFF'));
  assert.ok(refCsv.includes('100 BDT via বিকাশ'));
});

test('filterAndSortProducts matches english_name and multi-word English keywords', () => {
  const products = [
    {
      id: 1,
      category_id: 1,
      name: 'ট্রাভার্টিন ডোম টেবিল ল্যাম্প',
      english_name: 'Travertine Dome Table Lamp desk light',
      sku: 'PB-LGT-01',
      price: 2450,
      is_active: true,
    },
    {
      id: 2,
      category_id: 2,
      name: 'ফ্লুটেড ব্যাসল্ট সিরামিক ফুলদানি',
      english_name: 'Fluted Basalt Ceramic Vase Stoneware Vessel',
      sku: 'PB-CER-02',
      price: 1250,
      is_active: true,
    },
  ];

  const byPhrase = filterAndSortProducts(products, { search: 'table lamp' });
  assert.equal(byPhrase.length, 1);
  assert.equal(byPhrase[0].id, 1);

  const bySplitTokens = filterAndSortProducts(products, { search: 'ceramic vase' });
  assert.equal(bySplitTokens.length, 1);
  assert.equal(bySplitTokens[0].id, 2);

  const noMatch = filterAndSortProducts(products, { search: 'ceiling fan' });
  assert.equal(noMatch.length, 0);
});

test('cartReducer SYNC_CATALOG updates stale prices/stock and removes inactive items', () => {
  const initial = [
    { id: 1, name: 'ল্যাম্প', sku: 'PB-1', price: 1000, stock: 10, quantity: 4, image_url: '', category_name: 'লাইটিং' },
    { id: 2, name: 'পুরানো পণ্য', sku: 'PB-2', price: 500, stock: 5, quantity: 1, image_url: '', category_name: 'সিরামিক' },
  ];

  const synced = cartReducer(initial, {
    type: 'SYNC_CATALOG',
    products: [
      { id: 1, name: 'ল্যাম্প আপডেটেড', price: 2450, stock: 3, is_active: true, image_url: '/images/lamp.jpg', category_name: 'লাইটিং' },
      { id: 2, name: 'পুরানো পণ্য', price: 500, stock: 5, is_active: false },
    ],
  });

  assert.equal(synced.length, 1);
  assert.equal(synced[0].price, 2450);
  assert.equal(synced[0].stock, 3);
  assert.equal(synced[0].quantity, 3);
  assert.equal(synced[0].name, 'ল্যাম্প আপডেটেড');
});

test('validateCheckoutPayload and validateCheckoutPriceSync enforce server-side prices', () => {
  const checked = validateCheckoutPayload({
    customer_name: 'নাদিয়া রহমান',
    customer_phone: '01711234567',
    delivery_address: 'ঢাকা',
    expected_delivery_charge: 60,
    items: [{ product_id: 1, quantity: 2, expected_price: 2450 }],
  });
  assert.equal(checked.valid, true);
  assert.equal(checked.clean.expected_delivery_charge, 60);
  assert.equal(checked.clean.items[0].expected_price, 2450);

  const catalog = new Map([
    [1, { id: 1, name: 'ল্যাম্প', price: 2600, stock: 5, is_active: true }],
    [2, { id: 2, name: 'ফ্রি আইটেম', price: 0, stock: 5, is_active: true }],
  ]);

  // Price mismatch caught
  const mismatch = validateCheckoutPriceSync(
    [{ product_id: 1, quantity: 2, expected_price: 2450 }],
    catalog,
    60,
    60
  );
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.priceChanged, true);
  assert.equal(mismatch.mismatches.length, 1);
  assert.equal(mismatch.mismatches[0].server_price, 2600);

  // Delivery mismatch caught
  const deliveryMismatch = validateCheckoutPriceSync(
    [{ product_id: 1, quantity: 1, expected_price: 2600 }],
    catalog,
    0,
    60
  );
  assert.equal(deliveryMismatch.ok, false);
  assert.equal(deliveryMismatch.deliveryMismatch, true);

  // Exact match passes
  const exact = validateCheckoutPriceSync(
    [{ product_id: 1, quantity: 1, expected_price: 2600 }],
    catalog,
    60,
    60
  );
  assert.equal(exact.ok, true);

  // Zero/invalid server price rejected by calculateOrderTotals
  const invalidServerPrice = calculateOrderTotals([{ product_id: 2, quantity: 1 }], catalog);
  assert.equal(invalidServerPrice.ok, false);
});

test('resolveDeliveryCharge handles inside/outside Dhaka with legacy fallback', () => {
  const settings = {
    delivery_charge: 50,
    delivery_charge_inside_dhaka: 60,
    delivery_charge_outside_dhaka: 120,
  };
  assert.equal(resolveDeliveryCharge(settings, 'inside_dhaka'), 60);
  assert.equal(resolveDeliveryCharge(settings, 'outside_dhaka'), 120);
  assert.equal(resolveDeliveryCharge({ delivery_charge: 70 }, 'inside_dhaka'), 70);
  assert.equal(resolveDeliveryCharge({ delivery_charge: 0 }, 'outside_dhaka'), 0);
});

test('getDiscountPercent returns rounded discount percentage only when compare_at_price > price', () => {
  assert.equal(getDiscountPercent(800, 1000), 20);
  assert.equal(getDiscountPercent(1000, 1000), 0);
  assert.equal(getDiscountPercent(1200, 1000), 0);
  assert.equal(getDiscountPercent(500, null), 0);
  assert.equal(getDiscountPercent(0, 1000), 0);
});

test('formatWhatsAppUrl normalizes Bangladeshi numbers and encodes message', () => {
  const url = formatWhatsAppUrl('০১৭১১-২৩৪৫৬৭', 'হ্যালো');
  assert.equal(url, 'https://wa.me/8801711234567?text=%E0%A6%B9%E0%A7%8D%E0%A6%AF%E0%A6%BE%E0%A6%B2%E0%A7%8B');
  assert.equal(formatWhatsAppUrl('123', 'test'), '');
});

test('validateCouponPayload and evaluateCoupon validate rules and compute capped discounts', () => {
  const invalid = validateCouponPayload({ code: 'a', discount_type: 'percent', discount_value: 95 });
  assert.equal(invalid.ok, false);

  const validPct = validateCouponPayload({
    code: ' save10 ',
    discount_type: 'percent',
    discount_value: 10,
    min_order_amount: 500,
    max_uses: 2,
    expires_at: '2026-12-31',
    is_active: true,
  });
  assert.equal(validPct.ok, true);
  assert.equal(validPct.clean.code, 'SAVE10');

  const nowMs = Date.UTC(2026, 11, 1);
  const coupon = { ...validPct.clean, used_count: 0 };

  assert.equal(evaluateCoupon(coupon, 400, nowMs).ok, false);
  const okPct = evaluateCoupon(coupon, 1000, nowMs);
  assert.equal(okPct.ok, true);
  assert.equal(okPct.discount_amount, 100);

  assert.equal(evaluateCoupon({ ...coupon, used_count: 2 }, 1000, nowMs).ok, false);
  assert.equal(evaluateCoupon({ ...coupon, is_active: false }, 1000, nowMs).ok, false);
  assert.equal(evaluateCoupon(coupon, 1000, Date.UTC(2027, 0, 5)).ok, false);

  const fixed = { code: 'FLAT500', discount_type: 'fixed', discount_value: 500, min_order_amount: 0, is_active: true, used_count: 0 };
  assert.equal(evaluateCoupon(fixed, 300, nowMs).discount_amount, 300);
});

test('validateCheckoutPayload cleans delivery_zone and coupon_code', () => {
  const res = validateCheckoutPayload({
    customer_name: 'সাদিয়া ইসলাম',
    customer_phone: '01711234567',
    delivery_address: 'চট্টগ্রাম',
    delivery_zone: 'outside_dhaka',
    coupon_code: ' save10 ',
    items: [{ product_id: 1, quantity: 1 }],
  });
  assert.equal(res.valid, true);
  assert.equal(res.clean.delivery_zone, 'outside_dhaka');
  assert.equal(res.clean.coupon_code, 'SAVE10');
});

test('social URL normalization and validation handle WhatsApp, phone, email, and web URLs safely', () => {
  assert.equal(normalizeSocialUrl('whatsapp', '01711234567'), 'https://wa.me/8801711234567');
  assert.equal(normalizeSocialUrl('phone', '01711234567'), 'tel:+8801711234567');
  assert.equal(normalizeSocialUrl('email', 'info@paikaribazar.com'), 'mailto:info@paikaribazar.com');
  assert.equal(normalizeSocialUrl('facebook', 'facebook.com/paikaribazar'), 'https://facebook.com/paikaribazar');
  assert.equal(isSafeSocialUrl('javascript:alert(1)'), false);
  assert.equal(isSafeSocialUrl('https://m.me/paikaribazar'), true);

  const ok = validateSocialLinkPayload({
    platform: 'whatsapp',
    label: 'হোয়াটসঅ্যাপ',
    url: '01712345678',
    sort_order: 1,
    is_active: true,
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.clean.url, 'https://wa.me/8801712345678');

  const badJs = validateSocialLinkPayload({
    platform: 'website',
    label: 'ওয়েব',
    url: 'javascript:alert(1)',
  });
  assert.equal(badJs.ok, false);
});

test('phone-scoped coupons and per-phone limits validate strictly', () => {
  assert.equal(normalizeCouponPhone('০১৭১১-২৩৪৫৬৭'), '01711234567');
  assert.equal(normalizeCouponPhone('+8801811223344'), '01811223344');
  assert.equal(normalizeCouponPhone('12345'), '');

  const parsed = parseAllowedPhones('01711223344, +8801811223344\n০১৭১১-২২৩৩৪৪');
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.phones, ['01711223344', '01811223344']);

  const badPhones = parseAllowedPhones('01711223344, 1234');
  assert.equal(badPhones.ok, false);

  const missingSpecific = validateCouponPayload({
    code: 'VIP10',
    discount_type: 'percent',
    discount_value: 10,
    target_scope: 'specific',
    allowed_phones: '',
  });
  assert.equal(missingSpecific.ok, false);

  const validSpecific = validateCouponPayload({
    code: 'VIP10',
    discount_type: 'fixed',
    discount_value: 100,
    min_order_amount: 500,
    max_uses: 5,
    max_uses_per_phone: 1,
    target_scope: 'specific',
    allowed_phones: '01711223344, 01811223344',
  });
  assert.equal(validSpecific.ok, true);
  assert.equal(validSpecific.clean.target_scope, 'specific');
  assert.equal(validSpecific.clean.max_uses_per_phone, 1);
  assert.deepEqual(validSpecific.clean.allowed_phones, ['01711223344', '01811223344']);

  const coupon = { ...validSpecific.clean, used_count: 0 };
  const nowMs = Date.UTC(2026, 11, 1);

  assert.equal(evaluateCoupon(coupon, 800, nowMs, { requirePhone: true }).ok, false);
  assert.equal(
    evaluateCoupon(coupon, 800, nowMs, { phone: '01911223344', phoneUsedCount: 0, requirePhone: true }).ok,
    false
  );
  assert.equal(
    evaluateCoupon(coupon, 800, nowMs, { phone: '01711223344', phoneUsedCount: 1, requirePhone: true }).ok,
    false
  );
  const allowed = evaluateCoupon(coupon, 800, nowMs, {
    phone: '০১৭১১-২২৩৩৪৪',
    phoneUsedCount: 0,
    requirePhone: true,
  });
  assert.equal(allowed.ok, true);
  assert.equal(allowed.discount_amount, 100);
});

test('imo social platform normalizes phone numbers and safe URLs', () => {
  assert.equal(normalizeSocialUrl('imo', '01711223344'), 'tel:+8801711223344');
  assert.equal(normalizeSocialUrl('imo', 'call.imo.im/test'), 'https://call.imo.im/test');
  const valid = validateSocialLinkPayload({
    platform: 'imo',
    label: 'ইমো',
    url: '০১৭১১-২২৩৩৪৪',
    sort_order: 2,
    is_active: true,
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.clean.platform, 'imo');
  assert.equal(valid.clean.url, 'tel:+8801711223344');

  const invalid = validateSocialLinkPayload({
    platform: 'imo',
    label: 'ইমো',
    url: 'javascript:alert(1)',
  });
  assert.equal(invalid.ok, false);

  const withIcon = validateSocialLinkPayload({
    platform: 'imo',
    label: 'ইমো',
    url: '01711223344',
    icon_url: 'https://cdn.example.com/imo.png',
  });
  assert.equal(withIcon.ok, true);
  assert.equal(withIcon.clean.icon_url, 'https://cdn.example.com/imo.png');

  const emptyIcon = validateSocialLinkPayload({
    platform: 'whatsapp',
    label: 'হোয়াটসঅ্যাপ',
    url: '01711223344',
    icon_url: '',
  });
  assert.equal(emptyIcon.ok, true);
  assert.equal(emptyIcon.clean.icon_url, '');

  const badIcon = validateSocialLinkPayload({
    platform: 'whatsapp',
    label: 'হোয়াটসঅ্যাপ',
    url: '01711223344',
    icon_url: 'javascript:alert(1)',
  });
  assert.equal(badIcon.ok, false);
});

test('flash sale helpers validate safe URLs, payloads, and countdown timers', () => {
  assert.equal(isSafeFlashSaleUrl('#catalog'), true);
  assert.equal(isSafeFlashSaleUrl('/categories/skincare'), true);
  assert.equal(isSafeFlashSaleUrl('https://example.com/sale'), true);
  assert.equal(isSafeFlashSaleUrl('//evil.com'), false);
  assert.equal(isSafeFlashSaleUrl('javascript:alert(1)'), false);

  const missingTitle = validateFlashSalePayload({
    flash_sale_enabled: true,
    flash_sale_title: '',
  });
  assert.equal(missingTitle.ok, false);

  const badUrl = validateFlashSalePayload({
    flash_sale_enabled: true,
    flash_sale_title: 'ফ্ল্যাশ সেল',
    flash_sale_cta_url: 'javascript:alert(1)',
  });
  assert.equal(badUrl.ok, false);

  const valid = validateFlashSalePayload({
    flash_sale_enabled: true,
    flash_sale_badge: 'ফ্ল্যাশ সেল',
    flash_sale_title: 'কোরিয়ান বিউটিতে ৩০% ছাড়',
    flash_sale_subtitle: 'আজই অর্ডার করুন',
    flash_sale_cta_label: 'অফার দেখুন',
    flash_sale_cta_url: '#catalog',
    flash_sale_ends_at: '2026-12-25T12:00:00Z',
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.clean.flash_sale_cta_url, '#catalog');

  const nowMs = Date.UTC(2026, 11, 24, 10, 29, 45);
  const left = getFlashSaleTimeLeft('2026-12-25T12:00:00Z', nowMs);
  assert.equal(left.active, true);
  assert.equal(left.expired, false);
  assert.equal(left.days, 1);
  assert.equal(left.hours, 1);
  assert.equal(left.minutes, 30);
  assert.equal(left.seconds, 15);

  const expired = getFlashSaleTimeLeft('2026-12-20T00:00:00Z', nowMs);
  assert.equal(expired.active, false);
  assert.equal(expired.expired, true);
});

test('rateLimit utility enforces limits per IP, resets cleanly, and parses client IP', () => {
  const fakeReq = {
    headers: {
      get(name) {
        if (name === 'x-forwarded-for') return '203.0.113.9, 10.0.0.1';
        return '';
      },
    },
  };
  assert.equal(getClientIp(fakeReq), '203.0.113.9');
  assert.equal(getClientIp(null), 'unknown');

  const key = 'test-login';
  const ip = '198.51.100.7';
  resetRateLimit({ key, ip });

  const now = 1_700_000_000_000;
  const r1 = checkRateLimit({ key, ip, limit: 2, windowMs: 60_000, nowMs: now });
  const r2 = checkRateLimit({ key, ip, limit: 2, windowMs: 60_000, nowMs: now + 100 });
  const r3 = checkRateLimit({ key, ip, limit: 2, windowMs: 60_000, nowMs: now + 200 });
  assert.equal(r1.allowed, true);
  assert.equal(r2.allowed, true);
  assert.equal(r3.allowed, false);
  assert.ok(r3.retryAfterSec >= 59);

  // Window expiration allows fresh attempts
  const rAfter = checkRateLimit({ key, ip, limit: 2, windowMs: 60_000, nowMs: now + 61_000 });
  assert.equal(rAfter.allowed, true);

  resetRateLimit({ key, ip });
});

test('isSafeImageUrl blocks protocol-relative, javascript, data, and path traversal URLs', () => {
  assert.equal(isSafeImageUrl('https://cdn.example.com/item.webp'), true);
  assert.equal(isSafeImageUrl('/images/hero-interior.jpg'), true);
  assert.equal(isSafeImageUrl('//evil.example/payload.png'), false);
  assert.equal(isSafeImageUrl('/images/../secret.png'), false);
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('data:text/html,<script>alert(1)</script>'), false);
});

test('getOrderStatusStockAction restores on cancel, re-deducts on reopen, and skips other transitions', () => {
  assert.equal(getOrderStatusStockAction('pending', 'cancelled'), 'restore');
  assert.equal(getOrderStatusStockAction('confirmed', 'cancelled'), 'restore');
  assert.equal(getOrderStatusStockAction('delivered', 'cancelled'), 'restore');
  assert.equal(getOrderStatusStockAction('cancelled', 'pending'), 'deduct');
  assert.equal(getOrderStatusStockAction('cancelled', 'confirmed'), 'deduct');
  assert.equal(getOrderStatusStockAction('cancelled', 'delivered'), 'deduct');
  assert.equal(getOrderStatusStockAction('pending', 'confirmed'), 'none');
  assert.equal(getOrderStatusStockAction('confirmed', 'delivered'), 'none');
  assert.equal(getOrderStatusStockAction('cancelled', 'cancelled'), 'none');
});

test('cartReducer strictly respects zero stock on ADD, HYDRATE, and SYNC_CATALOG', () => {
  const zeroStockProduct = {
    id: 10,
    name: 'আউট অফ স্টক পণ্য',
    sku: 'PB-ZERO-10',
    price: 500,
    stock: 0,
    is_active: true,
  };
  assert.deepEqual(cartReducer([], { type: 'ADD', product: zeroStockProduct, quantity: 1 }), []);

  const hydrated = cartReducer([], {
    type: 'HYDRATE',
    items: [
      { id: 10, name: 'শূন্য স্টক', sku: 'PB-Z', price: 500, stock: 0, quantity: 1 },
      { id: 11, name: 'স্টকে আছে', sku: 'PB-OK', price: 300, stock: 2, quantity: 5 },
    ],
  });
  assert.equal(hydrated.length, 1);
  assert.equal(hydrated[0].id, 11);
  assert.equal(hydrated[0].quantity, 2);

  const synced = cartReducer(hydrated, {
    type: 'SYNC_CATALOG',
    products: [{ id: 11, name: 'স্টকে নেই', price: 300, stock: 0, is_active: true }],
  });
  assert.deepEqual(synced, []);
});

test('getClientIp rejects malformed forwarded header junk and falls back cleanly', () => {
  const junkReq = {
    headers: {
      get(name) {
        if (name === 'x-forwarded-for') return 'not-an-ip<script>, 10.0.0.1';
        if (name === 'x-real-ip') return '203.0.113.42';
        return '';
      },
    },
  };
  assert.equal(getClientIp(junkReq), '203.0.113.42');

  const bothJunkReq = {
    headers: {
      get(name) {
        if (name === 'x-forwarded-for') return 'evil-value!!';
        if (name === 'x-real-ip') return 'bad';
        return '';
      },
    },
  };
  assert.equal(getClientIp(bothJunkReq), 'unknown');
});

test('parsePriceFilterInput and filterProductsByPriceRange handle Bangla digits and bounds cleanly', () => {
  assert.equal(parsePriceFilterInput(''), null);
  assert.equal(parsePriceFilterInput('  ৳১,২৫০  '), 1250);
  assert.equal(parsePriceFilterInput('500.5'), 500.5);
  assert.equal(parsePriceFilterInput('-10'), null);
  assert.equal(parsePriceFilterInput('abc'), null);

  const items = [
    { id: 1, name: 'পণ্য ১', price: 300, is_active: true },
    { id: 2, name: 'পণ্য ২', price: 750, is_active: true },
    { id: 3, name: 'পণ্য ৩', price: 1500, is_active: true },
    { id: 4, name: 'পণ্য ৪', price: 2500, is_active: true },
    { id: 5, name: 'নিষ্ক্রিয়', price: 700, is_active: false },
  ];

  assert.equal(filterProductsByPriceRange(items).length, 4);
  assert.deepEqual(
    filterProductsByPriceRange(items, { maxPrice: '৫০০' }).map((p) => p.id),
    [1]
  );
  assert.deepEqual(
    filterProductsByPriceRange(items, { minPrice: '৫০০', maxPrice: '২০০০' }).map((p) => p.id),
    [2, 3]
  );
  // Swapped bounds still filter cleanly between min and max
  assert.deepEqual(
    filterProductsByPriceRange(items, { minPrice: '2000', maxPrice: '500' }).map((p) => p.id),
    [2, 3]
  );
  assert.deepEqual(
    filterProductsByPriceRange(items, { minPrice: '2000' }).map((p) => p.id),
    [4]
  );
});

test('isSystemAllCategory and sortCategoriesWithAllFirst keep all-categories protected and first', () => {
  const sys = { id: 9, name: 'সকল ক্যাটাগরি', slug: ALL_CATEGORIES_SLUG, display_order: 99 };
  const sysByFlag = { id: 10, name: 'সব', slug: 'custom', is_system: true };
  const catA = { id: 1, name: 'লাইটিং', slug: 'lighting', display_order: 1 };
  const catB = { id: 2, name: 'সিরামিক', slug: 'ceramics', display_order: 2 };

  assert.equal(isSystemAllCategory(sys), true);
  assert.equal(isSystemAllCategory(sysByFlag), true);
  assert.equal(isSystemAllCategory(catA), false);
  assert.equal(isSystemAllCategory(null), false);

  const sorted = sortCategoriesWithAllFirst([catA, catB, sys]);
  assert.deepEqual(
    sorted.map((c) => c.id),
    [9, 1, 2]
  );
});

test('computeCategoryShelfLayout fills row 1 first, adds row 2 only when needed, and scrolls when >2 rows', () => {
  // Desktop fits 8 cards/row: width=1156, card=134, gap=12
  assert.deepEqual(
    computeCategoryShelfLayout({ totalCount: 6, containerWidth: 1156, cardWidth: 134, gap: 12 }),
    { rows: 1, columns: 6, cardsPerRow: 8, needsScroll: false }
  );
  assert.deepEqual(
    computeCategoryShelfLayout({ totalCount: 8, containerWidth: 1156, cardWidth: 134, gap: 12 }),
    { rows: 1, columns: 8, cardsPerRow: 8, needsScroll: false }
  );
  assert.deepEqual(
    computeCategoryShelfLayout({ totalCount: 9, containerWidth: 1156, cardWidth: 134, gap: 12 }),
    { rows: 2, columns: 8, cardsPerRow: 8, needsScroll: false }
  );
  assert.deepEqual(
    computeCategoryShelfLayout({ totalCount: 16, containerWidth: 1156, cardWidth: 134, gap: 12 }),
    { rows: 2, columns: 8, cardsPerRow: 8, needsScroll: false }
  );
  assert.deepEqual(
    computeCategoryShelfLayout({ totalCount: 18, containerWidth: 1156, cardWidth: 134, gap: 12 }),
    { rows: 2, columns: 9, cardsPerRow: 8, needsScroll: true }
  );

  // Mobile fits 3 cards/row: width=366, card=116, gap=9
  assert.deepEqual(
    computeCategoryShelfLayout({ totalCount: 3, containerWidth: 366, cardWidth: 116, gap: 9 }),
    { rows: 1, columns: 3, cardsPerRow: 3, needsScroll: false }
  );
  assert.deepEqual(
    computeCategoryShelfLayout({ totalCount: 5, containerWidth: 366, cardWidth: 116, gap: 9 }),
    { rows: 2, columns: 3, cardsPerRow: 3, needsScroll: false }
  );
  assert.deepEqual(
    computeCategoryShelfLayout({ totalCount: 6, containerWidth: 366, cardWidth: 116, gap: 9 }),
    { rows: 2, columns: 3, cardsPerRow: 3, needsScroll: false }
  );
  assert.deepEqual(
    computeCategoryShelfLayout({ totalCount: 8, containerWidth: 366, cardWidth: 116, gap: 9 }),
    { rows: 2, columns: 4, cardsPerRow: 3, needsScroll: true }
  );
});

test('referral percentage, placeholder substitution, marquee URL safety, and offers guide validation work cleanly', () => {
  assert.equal(computeReferralPercent(100, 20), 20);
  assert.equal(computeReferralPercent(500, 75), 15);
  assert.equal(computeReferralPercent(300, 25), 8.3);
  assert.equal(computeReferralPercent(0, 20), 0);
  assert.equal(computeReferralPercent(100, 0), 0);

  assert.equal(formatReferralPercent(100, 20), '২০%');
  assert.equal(formatReferralPercent(300, 25), '৮.৩%');

  assert.equal(
    applyReferralRatePlaceholder('অর্ডারে {rate} এবং {percent}% কমিশন পাবেন।', '২০%'),
    'অর্ডারে ২০% এবং ২০% কমিশন পাবেন।'
  );

  assert.equal(isSafeMarqueeUrl(''), true);
  assert.equal(isSafeMarqueeUrl('/offers-guide'), true);
  assert.equal(isSafeMarqueeUrl('#catalog'), true);
  assert.equal(isSafeMarqueeUrl('https://example.com/promo'), true);
  assert.equal(isSafeMarqueeUrl('//evil.com'), false);
  assert.equal(isSafeMarqueeUrl('javascript:alert(1)'), false);

  assert.equal(validateOffersGuidePayload({}).ok, false);
  const validGuide = validateOffersGuidePayload({
    offers_guide_title: 'রেফার ও কুপন গাইড',
    offers_guide_subtitle: 'বিস্তারিত তথ্য',
    offers_guide_referral_title: 'রেফারেল',
    offers_guide_referral_body: '- {rate} কমিশন পাবেন',
    offers_guide_coupon_title: 'কুপন',
    offers_guide_coupon_body: '- % ছাড় পাবেন',
    offers_guide_note: 'শর্ত প্রযোজ্য',
  });
  assert.equal(validGuide.ok, true);
  assert.equal(validGuide.clean.offers_guide_referral_body, '- {rate} কমিশন পাবেন');
});
