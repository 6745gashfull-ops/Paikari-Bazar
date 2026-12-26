'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BadgePercent,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Download,
  Edit2,
  ExternalLink,
  FolderTree,
  HardDriveUpload,
  Images,
  LayoutDashboard,
  Link2,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Plus,
  Printer,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingCart,
  Store,
  Tag,
  Trash2,
  UserCog,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { EASE_EDITORIAL, SPRING_SNAPPY, STAGGER_CONTAINER, STAGGER_ITEM } from './MotionPrimitives';
import { AdminProductModal } from './AdminProductModal';
import { AdminCouponsTab } from './AdminCouponsTab';
import { AdminReviewsTab } from './AdminReviewsTab';
import { AdminPrivacyTab } from './AdminPrivacyTab';
import { AdminOffersGuideTab } from './AdminOffersGuideTab';
import { AdminSocialLinksTab } from './AdminSocialLinksTab';
import { AdminFlashSaleTab } from './AdminFlashSaleTab';
import { AdminOverviewInsights } from './AdminOverviewInsights';
import { AdminInvoiceModal } from './AdminInvoiceModal';
import { AdminImageUploadField } from './AdminImageUploadField';
import { AdminGitHubImageConfigTab } from './AdminGitHubImageConfigTab';
import { ProductVisual } from './ProductVisual';
import { CategoryLogo } from './CategoryLogo';
import { BrandLoader } from './BrandLoader';
import { ShimmerImage } from './ShimmerImage';
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  buildOrdersCsv,
  buildReferralsCsv,
  computePayoutDeduction,
  formatCurrency,
  hasNonAsciiChars,
  isSafeImageUrl,
  isSystemAllCategory,
  normalizeCouponCode,
  slugify,
  sortCategoriesWithAllFirst,
  toBanglaDigits,
  validateAsciiSlugInput,
} from '@/lib/commerce';
import { buildAdminHeaders } from '@/lib/adminClient';

function downloadCsvFile(filename, csvContent) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const PAYOUT_METHODS = ['বিকাশ', 'নগদ', 'রকেট', 'ব্যাংক ট্রান্সফার', 'নগদ টাকা', 'কুপন কোড'];

const TAB_LABELS = {
  overview: 'ওভারভিউ',
  products: 'পণ্যসমূহ',
  categories: 'ক্যাটাগরি',
  sliders: 'স্লাইডার',
  flash_sale: 'ফ্ল্যাশ সেল',
  orders: 'অর্ডারসমূহ',
  coupons: 'কুপন',
  reviews: 'রিভিউ',
  referrals: 'রেফারেল',
  social: 'সোশ্যাল লিংক',
  offers_guide: 'রেফার ও কুপন গাইড',
  privacy: 'প্রাইভেসি ও পলিসি',
  settings: 'সেটিংস',
  github_image_config: 'GitHub ইমেজ কনফিগ',
  profile: 'প্রোফাইল',
};

const ADMIN_NAV_ITEMS = [
  { key: 'overview', label: 'ওভারভিউ', Icon: LayoutDashboard },
  { key: 'products', label: 'পণ্যসমূহ', Icon: Package },
  { key: 'categories', label: 'ক্যাটাগরি', Icon: FolderTree },
  { key: 'sliders', label: 'স্লাইডার', Icon: Images },
  { key: 'flash_sale', label: 'ফ্ল্যাশ সেল', Icon: Zap },
  { key: 'orders', label: 'অর্ডারসমূহ', Icon: ShoppingCart },
  { key: 'coupons', label: 'কুপন', Icon: Tag },
  { key: 'reviews', label: 'রিভিউ', Icon: MessageSquare },
  { key: 'referrals', label: 'রেফারেল', Icon: Share2 },
  { key: 'social', label: 'সোশ্যাল লিংক', Icon: Link2 },
  { key: 'offers_guide', label: 'রেফার ও কুপন গাইড', Icon: BadgePercent },
  { key: 'privacy', label: 'প্রাইভেসি ও পলিসি', Icon: ShieldCheck },
  { key: 'settings', label: 'সেটিংস', Icon: Settings },
  { key: 'github_image_config', label: 'GitHub ইমেজ কনফিগ', Icon: HardDriveUpload },
  { key: 'profile', label: 'প্রোফাইল', Icon: UserCog },
];

const ADMIN_NAV_BY_KEY = Object.fromEntries(ADMIN_NAV_ITEMS.map((item) => [item.key, item]));

function formatBanglaDate(isoString) {
  if (!isoString) return '—';
  try {
    const formatted = new Intl.DateTimeFormat('bn-BD', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(isoString));
    return formatted;
  } catch {
    return toBanglaDigits(String(isoString).slice(0, 10));
  }
}

export function AdminDashboardClient({ initialSettings }) {
  const [authStatus, setAuthStatus] = useState({
    loading: true,
    hasAdmin: true,
    sessionConfigured: true,
  });
  const [authenticated, setAuthenticated] = useState(false);
  const [token, setToken] = useState('');
  const [adminUser, setAdminUser] = useState(null);

  // Auth form states
  const [authName, setAuthName] = useState('');
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Dashboard states
  const [activeTab, setActiveTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [overview, setOverview] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [settingsForm, setSettingsForm] = useState(initialSettings || {});
  const [siteName, setSiteName] = useState(initialSettings?.site_name || 'পাইকারি বাজার');
  const [currencySymbol, setCurrencySymbol] = useState(initialSettings?.currency_symbol || '৳');
  const [loadingData, setLoadingData] = useState(false);
  const [toast, setToast] = useState({ type: '', text: '' });

  // Product tab
  const [productSearch, setProductSearch] = useState('');
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState(null);

  // Category tab
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [editingCategoryPrevSlug, setEditingCategoryPrevSlug] = useState('');
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catSlugTouched, setCatSlugTouched] = useState(false);
  const [catDesc, setCatDesc] = useState('');
  const [catOrder, setCatOrder] = useState('1');
  const [catIcon, setCatIcon] = useState('Package');
  const [catLogoUrl, setCatLogoUrl] = useState('');
  const [catSaving, setCatSaving] = useState(false);
  const [catFormError, setCatFormError] = useState('');
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState(null);

  // Subcategory form
  const [editingSubId, setEditingSubId] = useState(null);
  const [editingSubPrevSlug, setEditingSubPrevSlug] = useState('');
  const [subCatId, setSubCatId] = useState('');
  const [subName, setSubName] = useState('');
  const [subSlug, setSubSlug] = useState('');
  const [subSlugTouched, setSubSlugTouched] = useState(false);
  const [subIcon, setSubIcon] = useState('Tag');
  const [subLogoUrl, setSubLogoUrl] = useState('');
  const [subSaving, setSubSaving] = useState(false);
  const [subFormError, setSubFormError] = useState('');
  const [confirmDeleteSubId, setConfirmDeleteSubId] = useState(null);

  // Orders tab
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [invoiceOrder, setInvoiceOrder] = useState(null);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [selectedOrderIds, setSelectedOrderIds] = useState([]);
  const [bulkStatus, setBulkStatus] = useState('');
  const [bulkCourierNote, setBulkCourierNote] = useState('');
  const [bulkSaving, setBulkSaving] = useState(false);

  // Settings tab
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [deliveryChargeTaka, setDeliveryChargeTaka] = useState(() =>
    String(Number(initialSettings?.delivery_charge) || 0)
  );

  // Referrals tab
  const [referralData, setReferralData] = useState({
    rule: {
      order_amount: Number(initialSettings?.referral_order_amount) || 100,
      commission: Number.isFinite(Number(initialSettings?.referral_commission))
        ? Number(initialSettings.referral_commission)
        : 20,
    },
    rows: [],
    totals: {
      totalReferrers: 0,
      totalReferralOrders: 0,
      totalPendingOrders: 0,
      totalDeliveredOrders: 0,
      totalRemainingOrderValue: 0,
      totalPayableCommission: 0,
      totalPaidCommission: 0,
    },
  });
  const [refOrderTaka, setRefOrderTaka] = useState(() =>
    String(Number(initialSettings?.referral_order_amount) || 100)
  );
  const [refCommTaka, setRefCommTaka] = useState(() =>
    String(
      Number.isFinite(Number(initialSettings?.referral_commission))
        ? Number(initialSettings.referral_commission)
        : 20
    )
  );
  const [refRuleSaving, setRefRuleSaving] = useState(false);
  const [expandedRefNumber, setExpandedRefNumber] = useState('');
  const [payoutModalRow, setPayoutModalRow] = useState(null);
  const [payoutAmountTaka, setPayoutAmountTaka] = useState('');
  const [payoutMethod, setPayoutMethod] = useState('বিকাশ');
  const [payoutCouponCode, setPayoutCouponCode] = useState('');
  const [payoutNote, setPayoutNote] = useState('');
  const [payoutSaving, setPayoutSaving] = useState(false);
  const [confirmDeletePayoutId, setConfirmDeletePayoutId] = useState(null);

  // Hero slider tab
  const [heroSlides, setHeroSlides] = useState([]);
  const [editingSlideId, setEditingSlideId] = useState(null);
  const [slideImageUrl, setSlideImageUrl] = useState('');
  const [slideProductId, setSlideProductId] = useState('');
  const [slideOrder, setSlideOrder] = useState('1');
  const [slideSaving, setSlideSaving] = useState(false);
  const [confirmDeleteSlideId, setConfirmDeleteSlideId] = useState(null);

  // Reviews tab
  const [reviewData, setReviewData] = useState({
    groups: [],
    totals: {
      totalReviews: 0,
      reviewedProductsCount: 0,
      overallAverage: 0,
    },
  });
  const [deletingReviewId, setDeletingReviewId] = useState(null);

  // GitHub image config tab
  const [githubImageConfig, setGithubImageConfig] = useState(null);

  // Profile tab
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileUsername, setProfileUsername] = useState('');
  const [profileCurrentPw, setProfileCurrentPw] = useState('');
  const [profileNewPw, setProfileNewPw] = useState('');
  const [profileConfirmPw, setProfileConfirmPw] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);

  function showToast(type, text) {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((curr) => (curr.text === text ? { type: '', text: '' } : curr));
    }, 3500);
  }

  useEffect(() => {
    const brand = siteName || 'পাইকারি বাজার';
    let nextTitle = `অ্যাডমিন প্যানেল — ${brand}`;
    if (!authenticated) {
      if (!authStatus.loading) {
        nextTitle = `${authStatus.hasAdmin ? 'অ্যাডমিন লগইন' : 'অ্যাডমিন সেটআপ'} — ${brand}`;
      }
    } else {
      const tabTitle = TAB_LABELS[activeTab] || 'অ্যাডমিন প্যানেল';
      nextTitle = `${tabTitle} — অ্যাডমিন | ${brand}`;
    }
    document.title = nextTitle;
    const timer = window.setTimeout(() => {
      if (document.title !== nextTitle) {
        document.title = nextTitle;
      }
    }, 50);
    return () => window.clearTimeout(timer);
  }, [authenticated, authStatus.loading, authStatus.hasAdmin, activeTab, siteName]);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  // Load initial admin setup & cookie session status (persisted for 15 days)
  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/status', { cache: 'no-store', credentials: 'same-origin' })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        const isAuthed = Boolean(data?.authenticated && data?.admin);
        setAuthStatus({
          loading: false,
          hasAdmin: Boolean(data?.hasAdmin),
          sessionConfigured: data?.sessionConfigured !== false,
        });
        if (isAuthed) {
          setAdminUser(data.admin);
          setLoadingData(true);
          setAuthenticated(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAuthStatus({ loading: false, hasAdmin: true, sessionConfigured: true });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Load dashboard data whenever admin session becomes active
  useEffect(() => {
    if (!authenticated) return;
    let cancelled = false;
    const headers = buildAdminHeaders(token);

    const urls = [
      '/api/admin/overview',
      '/api/admin/products',
      '/api/admin/categories',
      '/api/admin/orders',
      '/api/admin/settings',
      '/api/admin/referrals',
      '/api/admin/profile',
      '/api/admin/hero-slides',
      '/api/admin/reviews',
      '/api/admin/github-image-config',
    ];

    Promise.all(
      urls.map((url) =>
        fetch(url, { headers, credentials: 'same-origin', cache: 'no-store' }).then(async (r) => ({
          status: r.status,
          data: await r.json().catch(() => ({})),
        }))
      )
    )
      .then((results) => {
        if (cancelled) return;
        if (results.some((r) => r.status === 401)) {
          handleUnauthorized();
          setLoadingData(false);
          return;
        }
        const [ovRes, prodRes, catRes, ordRes, setRes, refRes, profRes, slideRes, revRes, ghCfgRes] =
          results.map((r) => r.data);
        setOverview(ovRes);
        const prodList = Array.isArray(prodRes?.products) ? prodRes.products : [];
        const catList = Array.isArray(catRes?.categories) ? catRes.categories : [];
        const ordList = Array.isArray(ordRes?.orders) ? ordRes.orders : [];
        const slideList = Array.isArray(slideRes?.slides) ? slideRes.slides : [];
        setProducts(prodList);
        setCategories(catList);
        setOrders(ordList);
        setHeroSlides(slideList);
        setSlideOrder(String(slideList.length + 1));
        if (Array.isArray(revRes?.groups) && revRes?.totals) {
          setReviewData(revRes);
        }
        const firstAssignable = catList.find((c) => !isSystemAllCategory(c));
        if (firstAssignable) {
          setSubCatId((curr) => curr || String(firstAssignable.id));
        }
        if (setRes?.settings) {
          setSettingsForm(setRes.settings);
          setSiteName(setRes.settings.site_name || 'পাইকারি বাজার');
          setCurrencySymbol(setRes.settings.currency_symbol || '৳');
          setDeliveryChargeTaka(String(Number(setRes.settings.delivery_charge) || 0));
        }
        if (refRes?.rule && Array.isArray(refRes?.rows)) {
          setReferralData(refRes);
          setRefOrderTaka(String(Number(refRes.rule.order_amount) || 100));
          setRefCommTaka(String(Number(refRes.rule.commission) || 0));
        }
        if (profRes?.admin) {
          setProfileName(profRes.admin.name || '');
          setProfilePhone(profRes.admin.phone || '');
          setProfileUsername(profRes.admin.username || '');
        }
        if (ghCfgRes?.config) {
          setGithubImageConfig(ghCfgRes.config);
        }
        setLoadingData(false);
      })
      .catch(() => {
        if (!cancelled) {
          setLoadingData(false);
          setToast({ type: 'error', text: 'ড্যাশবোর্ডের তথ্য লোড করা যায়নি।' });
        }
      });

    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticated]);

  function handleUnauthorized(msg) {
    handleLogout();
    setAuthError(
      msg || 'আপনার সেশনের মেয়াদ শেষ হয়েছে বা অনুমোদন বাতিল হয়েছে। অনুগ্রহ করে আবার লগইন করুন।'
    );
  }

  async function adminFetch(url, options = {}) {
    const activeToken = options.token !== undefined ? options.token : token;
    const headers = buildAdminHeaders(activeToken, options.headers || {});
    const res = await fetch(url, {
      ...options,
      headers,
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      handleUnauthorized(data?.error);
      return { res, data, unauthorized: true };
    }
    return { res, data, unauthorized: false };
  }

  async function refreshDashboardData(activeToken = token) {
    if (!authenticated && !activeToken) return;
    const urls = [
      '/api/admin/overview',
      '/api/admin/products',
      '/api/admin/categories',
      '/api/admin/orders',
      '/api/admin/settings',
      '/api/admin/referrals',
      '/api/admin/profile',
      '/api/admin/hero-slides',
      '/api/admin/reviews',
      '/api/admin/github-image-config',
    ];
    try {
      const results = await Promise.all(
        urls.map((url) => adminFetch(url, { token: activeToken }))
      );
      if (results.some((r) => r.unauthorized)) return;
      const [ovRes, prodRes, catRes, ordRes, setRes, refRes, profRes, slideRes, revRes, ghCfgRes] =
        results.map((r) => r.data);
      setOverview(ovRes);
      if (Array.isArray(prodRes?.products)) setProducts(prodRes.products);
      if (Array.isArray(catRes?.categories)) {
        setCategories(catRes.categories);
        const firstAssignable = catRes.categories.find((c) => !isSystemAllCategory(c));
        if (firstAssignable) {
          setSubCatId((curr) => curr || String(firstAssignable.id));
        }
      }
      if (Array.isArray(ordRes?.orders)) setOrders(ordRes.orders);
      if (Array.isArray(slideRes?.slides)) {
        setHeroSlides(slideRes.slides);
      }
      if (Array.isArray(revRes?.groups) && revRes?.totals) {
        setReviewData(revRes);
      }
      if (setRes?.settings) {
        setSettingsForm(setRes.settings);
        setSiteName(setRes.settings.site_name || 'পাইকারি বাজার');
        setCurrencySymbol(setRes.settings.currency_symbol || '৳');
        setDeliveryChargeTaka(String(Number(setRes.settings.delivery_charge) || 0));
      }
      if (refRes?.rule && Array.isArray(refRes?.rows)) {
        setReferralData(refRes);
        setRefOrderTaka(String(Number(refRes.rule.order_amount) || 100));
        setRefCommTaka(String(Number(refRes.rule.commission) || 0));
      }
      if (ghCfgRes?.config) {
        setGithubImageConfig(ghCfgRes.config);
      }
      if (profRes?.admin) {
        setProfileName(profRes.admin.name || '');
        setProfilePhone(profRes.admin.phone || '');
        setProfileUsername(profRes.admin.username || '');
      }
    } catch {
      showToast('error', 'তথ্য রিফ্রেশ করা যায়নি।');
    }
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);

    try {
      const endpoint = authStatus.hasAdmin ? '/api/admin/login' : '/api/admin/bootstrap';
      const body = authStatus.hasAdmin
        ? { username: authUsername, password: authPassword }
        : { name: authName, username: authUsername, password: authPassword };

      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data?.error || 'প্রবেশ করা যায়নি। তথ্য যাচাই করুন।');
        setAuthSubmitting(false);
        return;
      }

      setAdminUser(data.admin);
      setAuthStatus({ loading: false, hasAdmin: true, sessionConfigured: true });
      setLoadingData(true);
      setToken(data.token || '');
      setAuthenticated(true);
      setAuthPassword('');
    } catch {
      setAuthError('নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLogout(options = {}) {
    if (options?.skipRemote !== true) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
        });
      } catch {
        // Ignore network errors when clearing logout cookie
      }
    }
    setAuthenticated(false);
    setToken('');
    setAdminUser(null);
    setOverview(null);
    setProducts([]);
    setCategories([]);
    setOrders([]);
    setReferralData({
      rule: { order_amount: 100, commission: 20 },
      rows: [],
      totals: {
        totalReferrers: 0,
        totalReferralOrders: 0,
        totalPendingOrders: 0,
        totalDeliveredOrders: 0,
        totalRemainingOrderValue: 0,
        totalPayableCommission: 0,
        totalPaidCommission: 0,
      },
    });
    setHeroSlides([]);
    setGithubImageConfig(null);
    setEditingSlideId(null);
    setSlideImageUrl('');
    setSlideProductId('');
    setSlideOrder('1');
    setConfirmDeleteSlideId(null);
    setReviewData({
      groups: [],
      totals: { totalReviews: 0, reviewedProductsCount: 0, overallAverage: 0 },
    });
    setDeletingReviewId(null);
    setInvoiceOrder(null);
    setPayoutModalRow(null);
    setProfileName('');
    setProfilePhone('');
    setProfileUsername('');
    setProfileCurrentPw('');
    setProfileNewPw('');
    setProfileConfirmPw('');
    setAuthUsername('');
    setAuthPassword('');
    setToast({ type: '', text: '' });
  }

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      [p.name, p.english_name, p.sku, p.category_name, p.subcategory_name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [products, productSearch]);

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'all') return orders;
    return orders.filter((o) => o.status === orderStatusFilter);
  }, [orders, orderStatusFilter]);

  async function handleDeleteProduct(id) {
    try {
      const { res, data, unauthorized } = await adminFetch(`/api/admin/products/${id}`, {
        method: 'DELETE',
      });
      if (unauthorized) return;
      if (!res.ok) {
        showToast('error', data?.error || 'পণ্য মুছে ফেলা যায়নি।');
        return;
      }
      setConfirmDeleteProdId(null);
      showToast('ok', 'পণ্য সফলভাবে মুছে ফেলা হয়েছে।');
      await refreshDashboardData();
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    }
  }

  function resetCategoryForm() {
    setEditingCategoryId(null);
    setEditingCategoryPrevSlug('');
    setCatName('');
    setCatSlug('');
    setCatSlugTouched(false);
    setCatDesc('');
    setCatOrder(String(categories.length + 1));
    setCatIcon('Package');
    setCatLogoUrl('');
    setCatFormError('');
  }

  function startEditCategory(cat) {
    setEditingCategoryId(cat.id);
    setEditingCategoryPrevSlug(String(cat.slug || '').trim());
    setCatName(cat.name || '');
    setCatSlug(cat.slug || '');
    setCatSlugTouched(true);
    setCatDesc(cat.description || '');
    setCatOrder(String(cat.display_order ?? 0));
    setCatIcon(cat.logo_icon || 'Package');
    setCatLogoUrl(cat.logo_url || '');
    setCatFormError('');
  }

  const editingCategoryIsSystem = Boolean(
    editingCategoryId &&
      isSystemAllCategory(categories.find((c) => Number(c.id) === Number(editingCategoryId)))
  );

  const orderedAdminCategories = useMemo(
    () => sortCategoriesWithAllFirst(categories),
    [categories]
  );

  const assignableCategories = useMemo(
    () => orderedAdminCategories.filter((c) => !isSystemAllCategory(c)),
    [orderedAdminCategories]
  );

  async function handleSaveCategory(e) {
    e.preventDefault();
    setCatFormError('');
    const trimmedSlug = catSlug.trim();
    const keepsLegacySlug =
      Boolean(editingCategoryId) &&
      Boolean(trimmedSlug) &&
      hasNonAsciiChars(editingCategoryPrevSlug) &&
      trimmedSlug === editingCategoryPrevSlug;
    if (!editingCategoryIsSystem) {
      const slugCheck = validateAsciiSlugInput(trimmedSlug);
      if (!slugCheck.ok && !keepsLegacySlug) {
        setCatFormError(slugCheck.error);
        showToast('error', slugCheck.error);
        return;
      }
    }
    setCatSaving(true);
    try {
      const isEdit = Boolean(editingCategoryId);
      const endpoint = isEdit
        ? `/api/admin/categories/${editingCategoryId}`
        : '/api/admin/categories';
      const { res, data, unauthorized } = await adminFetch(endpoint, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: catName,
          slug: trimmedSlug,
          description: catDesc,
          display_order: Number(catOrder) || 0,
          logo_icon: catIcon,
          logo_url: catLogoUrl,
        }),
      });
      if (unauthorized) return;
      if (!res.ok) {
        const msg = data?.error || 'ক্যাটাগরি সংরক্ষণ করা যায়নি।';
        setCatFormError(msg);
        showToast('error', msg);
        setCatSaving(false);
        return;
      }
      resetCategoryForm();
      showToast('ok', isEdit ? 'ক্যাটাগরি আপডেট হয়েছে।' : 'নতুন ক্যাটাগরি যোগ হয়েছে।');
      await refreshDashboardData();
    } catch {
      setCatFormError('নেটওয়ার্ক সমস্যা হয়েছে।');
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    } finally {
      setCatSaving(false);
    }
  }

  async function handleDeleteCategory(id) {
    try {
      const { res, data, unauthorized } = await adminFetch(`/api/admin/categories/${id}`, {
        method: 'DELETE',
      });
      if (unauthorized) return;
      if (!res.ok) {
        showToast('error', data?.error || 'ক্যাটাগরি মুছে ফেলা যায়নি।');
        setConfirmDeleteCatId(null);
        return;
      }
      setConfirmDeleteCatId(null);
      if (editingCategoryId === id) resetCategoryForm();
      showToast('ok', 'ক্যাটাগরি মুছে ফেলা হয়েছে।');
      await refreshDashboardData();
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    }
  }

  function resetSubcategoryForm() {
    setEditingSubId(null);
    setEditingSubPrevSlug('');
    setSubName('');
    setSubSlug('');
    setSubSlugTouched(false);
    setSubIcon('Tag');
    setSubLogoUrl('');
    setSubFormError('');
  }

  function startEditSubcategory(sub) {
    setEditingSubId(sub.id);
    setEditingSubPrevSlug(String(sub.slug || '').trim());
    setSubCatId(String(sub.category_id));
    setSubName(sub.name || '');
    setSubSlug(sub.slug || '');
    setSubSlugTouched(true);
    setSubIcon(sub.logo_icon || 'Tag');
    setSubLogoUrl(sub.logo_url || '');
    setSubFormError('');
  }

  async function handleSaveSubcategory(e) {
    e.preventDefault();
    setSubFormError('');
    const trimmedSlug = subSlug.trim();
    const keepsLegacySlug =
      Boolean(editingSubId) &&
      Boolean(trimmedSlug) &&
      hasNonAsciiChars(editingSubPrevSlug) &&
      trimmedSlug === editingSubPrevSlug;
    const slugCheck = validateAsciiSlugInput(trimmedSlug);
    if (!slugCheck.ok && !keepsLegacySlug) {
      setSubFormError(slugCheck.error);
      showToast('error', slugCheck.error);
      return;
    }
    setSubSaving(true);
    try {
      const isEdit = Boolean(editingSubId);
      const endpoint = isEdit
        ? `/api/admin/subcategories/${editingSubId}`
        : '/api/admin/subcategories';
      const { res, data, unauthorized } = await adminFetch(endpoint, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category_id: Number(subCatId),
          name: subName,
          slug: trimmedSlug,
          logo_icon: subIcon,
          logo_url: subLogoUrl,
        }),
      });
      if (unauthorized) return;
      if (!res.ok) {
        const msg = data?.error || 'সাব-ক্যাটাগরি সংরক্ষণ করা যায়নি।';
        setSubFormError(msg);
        showToast('error', msg);
        setSubSaving(false);
        return;
      }
      resetSubcategoryForm();
      showToast('ok', isEdit ? 'সাব-ক্যাটাগরি আপডেট হয়েছে।' : 'নতুন সাব-ক্যাটাগরি যোগ হয়েছে।');
      await refreshDashboardData();
    } catch {
      setSubFormError('নেটওয়ার্ক সমস্যা হয়েছে।');
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    } finally {
      setSubSaving(false);
    }
  }

  async function handleDeleteSubcategory(id) {
    try {
      const { res, data, unauthorized } = await adminFetch(`/api/admin/subcategories/${id}`, {
        method: 'DELETE',
      });
      if (unauthorized) return;
      if (!res.ok) {
        showToast('error', data?.error || 'সাব-ক্যাটাগরি মুছে ফেলা যায়নি।');
        return;
      }
      setConfirmDeleteSubId(null);
      if (editingSubId === id) resetSubcategoryForm();
      showToast('ok', 'সাব-ক্যাটাগরি মুছে ফেলা হয়েছে।');
      await refreshDashboardData();
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    }
  }

  function resetSlideForm(nextCount = heroSlides.length) {
    setEditingSlideId(null);
    setSlideImageUrl('');
    setSlideProductId('');
    setSlideOrder(String(nextCount + 1));
  }

  function startEditSlide(slide) {
    setEditingSlideId(slide.id);
    setSlideImageUrl(slide.image_url || '');
    setSlideProductId(slide.product_id ? String(slide.product_id) : '');
    setSlideOrder(String(slide.display_order ?? 0));
  }

  async function handleSaveSlide(e) {
    e.preventDefault();
    if (!slideImageUrl.trim()) {
      showToast('error', 'অনুগ্রহ করে স্লাইডারের ছবি আপলোড করুন।');
      return;
    }
    if (!slideProductId) {
      showToast('error', 'অনুগ্রহ করে একটি পণ্য নির্বাচন করুন।');
      return;
    }
    setSlideSaving(true);
    try {
      const isEdit = Boolean(editingSlideId);
      const endpoint = isEdit
        ? `/api/admin/hero-slides/${editingSlideId}`
        : '/api/admin/hero-slides';
      const { res, data, unauthorized } = await adminFetch(endpoint, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_url: slideImageUrl.trim(),
          product_id: Number(slideProductId),
          display_order: Number(slideOrder) || 0,
        }),
      });
      if (unauthorized) return;
      if (!res.ok) {
        showToast('error', data?.error || 'স্লাইডার ছবি সংরক্ষণ করা যায়নি।');
        setSlideSaving(false);
        return;
      }
      const nextCount = isEdit ? heroSlides.length : heroSlides.length + 1;
      resetSlideForm(nextCount);
      showToast('ok', isEdit ? 'স্লাইডার ছবি আপডেট হয়েছে।' : 'নতুন স্লাইডার ছবি যোগ হয়েছে।');
      await refreshDashboardData();
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    } finally {
      setSlideSaving(false);
    }
  }

  async function handleDeleteSlide(id) {
    try {
      const { res, data, unauthorized } = await adminFetch(`/api/admin/hero-slides/${id}`, {
        method: 'DELETE',
      });
      if (unauthorized) return;
      if (!res.ok) {
        showToast('error', data?.error || 'স্লাইডার ছবি মুছে ফেলা যায়নি।');
        setConfirmDeleteSlideId(null);
        return;
      }
      setConfirmDeleteSlideId(null);
      if (editingSlideId === id) {
        resetSlideForm(Math.max(0, heroSlides.length - 1));
      }
      showToast('ok', 'স্লাইডার ছবি মুছে ফেলা হয়েছে।');
      await refreshDashboardData();
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    }
  }

  async function handleDeleteReview(reviewId) {
    setDeletingReviewId(reviewId);
    try {
      const { res, data, unauthorized } = await adminFetch(`/api/admin/reviews/${reviewId}`, {
        method: 'DELETE',
      });
      if (unauthorized) return;
      if (!res.ok) {
        showToast('error', data?.error || 'রিভিউ মুছে ফেলা যায়নি।');
        return;
      }
      if (Array.isArray(data?.groups) && data?.totals) {
        setReviewData({ groups: data.groups, totals: data.totals });
      } else {
        await refreshDashboardData();
      }
      showToast('ok', 'রিভিউটি সফলভাবে মুছে ফেলা হয়েছে।');
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    } finally {
      setDeletingReviewId(null);
    }
  }

  async function handleOrderStatusChange(orderId, nextStatus) {
    setUpdatingOrderId(orderId);
    try {
      const { res, data, unauthorized } = await adminFetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (unauthorized) return;
      if (!res.ok) {
        showToast('error', data?.error || 'অর্ডার স্ট্যাটাস আপডেট হয়নি।');
        return;
      }
      showToast('ok', `অর্ডারের অবস্থা "${ORDER_STATUS_LABELS[nextStatus]}" করা হয়েছে।`);
      await refreshDashboardData();
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    } finally {
      setUpdatingOrderId(null);
    }
  }

  async function handleOrderNoteSave(orderId, courierNote) {
    setUpdatingOrderId(orderId);
    try {
      const { res, data, unauthorized } = await adminFetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courier_note: courierNote }),
      });
      if (unauthorized) return;
      if (!res.ok) {
        showToast('error', data?.error || 'কুরিয়ার নোট সংরক্ষণ হয়নি।');
        return;
      }
      showToast('ok', 'কুরিয়ার নোট সংরক্ষণ হয়েছে।');
      await refreshDashboardData();
      return true;
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
      return false;
    } finally {
      setUpdatingOrderId(null);
    }
  }

  async function handleBulkOrdersUpdate() {
    if (selectedOrderIds.length === 0) return;
    if (!bulkStatus && !bulkCourierNote.trim()) {
      showToast('error', 'একটি স্ট্যাটাস অথবা কুরিয়ার নোট দিন।');
      return;
    }
    setBulkSaving(true);
    try {
      const payload = { ids: selectedOrderIds };
      if (bulkStatus) payload.status = bulkStatus;
      if (bulkCourierNote.trim()) payload.courier_note = bulkCourierNote.trim();
      const { res, data, unauthorized } = await adminFetch('/api/admin/orders/bulk', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (unauthorized) return;
      if (!res.ok) {
        showToast('error', data?.error || 'বাল্ক আপডেট ব্যর্থ হয়েছে।');
        return;
      }
      showToast(
        'ok',
        `${toBanglaDigits(data.updatedCount || selectedOrderIds.length)}টি অর্ডার সফলভাবে আপডেট হয়েছে।`
      );
      setSelectedOrderIds([]);
      setBulkStatus('');
      setBulkCourierNote('');
      await refreshDashboardData();
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    } finally {
      setBulkSaving(false);
    }
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    setSettingsSaving(true);
    try {
      const parsedDelivery = Number(deliveryChargeTaka);
      const deliveryCharge =
        Number.isFinite(parsedDelivery) && parsedDelivery >= 0
          ? Math.round(parsedDelivery * 100) / 100
          : 0;
      const { res, data, unauthorized } = await adminFetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...settingsForm,
          delivery_charge: deliveryCharge,
          whatsapp_number: (settingsForm.whatsapp_number || '').trim(),
          logo_url: (settingsForm.logo_url || '').trim(),
          favicon_url: (settingsForm.favicon_url || '').trim(),
          social_preview_url: (settingsForm.social_preview_url || '').trim(),
        }),
      });
      if (unauthorized) return;
      if (!res.ok) {
        showToast('error', data?.error || 'সেটিংস সংরক্ষণ করা যায়নি।');
        setSettingsSaving(false);
        return;
      }
      setSettingsForm(data.settings);
      setSiteName(data.settings.site_name || 'পাইকারি বাজার');
      setCurrencySymbol(data.settings.currency_symbol || '৳');
      setDeliveryChargeTaka(String(Number(data.settings.delivery_charge) || 0));
      showToast('ok', 'ওয়েবসাইটের সকল সেটিংস সফলভাবে সংরক্ষণ হয়েছে।');
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    } finally {
      setSettingsSaving(false);
    }
  }

  async function handleSaveReferralRule(e) {
    e.preventDefault();
    setRefRuleSaving(true);
    try {
      const orderAmount = Math.round((Number(refOrderTaka) || 0) * 100) / 100;
      const commAmount = Math.round((Number(refCommTaka) || 0) * 100) / 100;
      const { res, data, unauthorized } = await adminFetch('/api/admin/referrals/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referral_order_amount: orderAmount,
          referral_commission: commAmount,
        }),
      });
      if (unauthorized) return;
      if (!res.ok) {
        showToast('error', data?.error || 'কমিশন নিয়ম সংরক্ষণ করা যায়নি।');
        return;
      }
      showToast('ok', 'রেফারেল কমিশন নিয়ম সফলভাবে আপডেট হয়েছে।');
      await refreshDashboardData();
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    } finally {
      setRefRuleSaving(false);
    }
  }

  function openPayoutModal(row) {
    setPayoutModalRow(row);
    const defaultTaka = Number(row?.payable_commission) || 0;
    setPayoutAmountTaka(defaultTaka > 0 ? String(defaultTaka) : '');
    setPayoutMethod('বিকাশ');
    setPayoutCouponCode('');
    setPayoutNote('');
  }

  async function handleSubmitPayout(e) {
    e.preventDefault();
    if (!payoutModalRow) return;
    const amount = Math.round((Number(payoutAmountTaka) || 0) * 100) / 100;
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast('error', 'পরিশোধের সঠিক পরিমাণ লিখুন।');
      return;
    }
    const isCouponPayout = payoutMethod === 'কুপন কোড';
    const cleanCouponCode = isCouponPayout ? normalizeCouponCode(payoutCouponCode) : '';
    if (isCouponPayout && cleanCouponCode.length < 2) {
      showToast('error', 'অনুগ্রহ করে কমপক্ষে ২ অক্ষরের একটি সঠিক কুপন কোড লিখুন।');
      return;
    }
    setPayoutSaving(true);
    try {
      const { res, data, unauthorized } = await adminFetch('/api/admin/referrals/payouts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referral_number: payoutModalRow.referral_number,
          amount,
          payment_method: payoutMethod,
          coupon_code: isCouponPayout ? cleanCouponCode : undefined,
          note: payoutNote,
        }),
      });
      if (unauthorized) return;
      if (!res.ok) {
        showToast('error', data?.error || 'কমিশন পরিশোধ সংরক্ষণ করা যায়নি।');
        return;
      }
      if (data.dashboard) {
        setReferralData(data.dashboard);
      }
      setPayoutModalRow(null);
      setPayoutAmountTaka('');
      setPayoutCouponCode('');
      setPayoutNote('');
      showToast(
        'ok',
        data.coupon?.code
          ? `কমিশন পরিশোধ হয়েছে এবং কুপন কোড (${data.coupon.code}) তৈরি হয়েছে।`
          : 'কমিশন পরিশোধ সংরক্ষণ হয়েছে এবং সমানুপাতিক অর্ডার মূল্য কাটা হয়েছে।'
      );
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    } finally {
      setPayoutSaving(false);
    }
  }

  async function handleDeletePayout(payoutId) {
    try {
      const { res, data, unauthorized } = await adminFetch(`/api/admin/referrals/payouts/${payoutId}`, {
        method: 'DELETE',
      });
      if (unauthorized) return;
      if (!res.ok) {
        showToast('error', data?.error || 'পেমেন্ট রেকর্ড মুছে ফেলা যায়নি।');
        return;
      }
      setConfirmDeletePayoutId(null);
      if (data.dashboard) setReferralData(data.dashboard);
      showToast('ok', 'পেমেন্ট রেকর্ড বাতিল করে হিসাব পুনরায় সমন্বয় করা হয়েছে।');
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (profileNewPw && profileNewPw !== profileConfirmPw) {
      showToast('error', 'নতুন পাসওয়ার্ড ও নিশ্চিত পাসওয়ার্ড মেলেনি।');
      return;
    }
    setProfileSaving(true);
    try {
      const { res, data, unauthorized } = await adminFetch('/api/admin/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: profileName,
          phone: profilePhone,
          current_password: profileCurrentPw,
          new_password: profileNewPw,
        }),
      });
      if (unauthorized) return;
      if (!res.ok) {
        showToast('error', data?.error || 'প্রোফাইল আপডেট করা যায়নি।');
        return;
      }
      if (data.token) setToken(data.token);
      if (data.admin) {
        setAdminUser(data.admin);
        setProfileName(data.admin.name || '');
        setProfilePhone(data.admin.phone || '');
      }
      setProfileCurrentPw('');
      setProfileNewPw('');
      setProfileConfirmPw('');
      showToast('ok', 'অ্যাডমিন প্রোফাইল সফলভাবে আপডেট হয়েছে।');
    } catch {
      showToast('error', 'নেটওয়ার্ক সমস্যা হয়েছে।');
    } finally {
      setProfileSaving(false);
    }
  }

  function updateSettingField(key, value) {
    setSettingsForm((prev) => ({ ...prev, [key]: value }));
  }

  /* =====================
     AUTH SCREEN
     ===================== */
  if (!authenticated) {
    return (
      <div className="admin-auth-shell">
        <motion.div
          className="admin-auth-card"
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.42, ease: EASE_EDITORIAL }}
        >
          <div className="admin-auth-header">
            <Link
              href="/"
              className={`brand-wordmark ${
                settingsForm.logo_url && isSafeImageUrl(settingsForm.logo_url)
                  ? 'has-custom-logo'
                  : ''
              }`}
              style={{ marginBottom: '12px' }}
            >
              {settingsForm.logo_url && isSafeImageUrl(settingsForm.logo_url) ? (
                <ShimmerImage
                  src={settingsForm.logo_url.trim()}
                  alt={siteName}
                  className="admin-auth-logo-full"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <>
                  <span className="brand-mark" aria-hidden="true">
                    <Store size={18} />
                  </span>
                  <span className="brand-wordmark-text">{siteName}</span>
                </>
              )}
            </Link>
            {authStatus.loading ? (
              <BrandLoader compact label="অ্যাডমিন প্যানেল যাচাই হচ্ছে..." />
            ) : (
              <>
                <h1 className="panel-heading" style={{ fontSize: '22px' }}>
                  {authStatus.hasAdmin ? 'অ্যাডমিন লগইন' : 'প্রথম অ্যাডমিন অ্যাকাউন্ট তৈরি করুন'}
                </h1>
                <p className="panel-subheading">
                  {authStatus.hasAdmin
                    ? 'পণ্য, ক্যাটাগরি, অর্ডার ও ওয়েবসাইট সেটিংস পরিচালনা করতে লগইন করুন।'
                    : 'এখনো কোনো অ্যাডমিন অ্যাকাউন্ট নেই। নিচের ফর্ম পূরণ করে প্রথম অ্যাডমিন অ্যাকাউন্ট সেট করুন।'}
                </p>
              </>
            )}
          </div>

          <AnimatePresence initial={false}>
            {!authStatus.loading && !authStatus.sessionConfigured && (
              <motion.div
                className="alert-box is-error"
                role="alert"
                style={{ marginBottom: '16px' }}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                সার্ভার এনভায়রনমেন্টে <code>ADMIN_SESSION_SECRET</code> কনফিগার করা নেই। এনভায়রনমেন্ট ভ্যারিয়েবলে কমপক্ষে ১৬ অক্ষরের সিক্রেট যোগ করুন।
              </motion.div>
            )}
            {authError && (
              <motion.div
                className="alert-box is-error"
                role="alert"
                style={{ marginBottom: '16px' }}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                {authError}
              </motion.div>
            )}
          </AnimatePresence>

          {!authStatus.loading && (
            <form onSubmit={handleAuthSubmit} className="form-grid">
              {!authStatus.hasAdmin && (
                <div className="field-group">
                  <label htmlFor="admin_name" className="field-label">
                    অ্যাডমিনের পূর্ণ নাম *
                  </label>
                  <input
                    id="admin_name"
                    type="text"
                    className="field-input"
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    required
                    placeholder="যেমন: মো. কামরুল ইসলাম"
                  />
                </div>
              )}

              <div className="field-group">
                <label htmlFor="admin_username" className="field-label">
                  ইউজারনেম *
                </label>
                <input
                  id="admin_username"
                  type="text"
                  className="field-input"
                  value={authUsername}
                  onChange={(e) => setAuthUsername(e.target.value)}
                  required
                  autoComplete="username"
                  placeholder="ইংরেজি ছোট হাতের অক্ষর (যেমন: admin)"
                />
              </div>

              <div className="field-group">
                <label htmlFor="admin_password" className="field-label">
                  পাসওয়ার্ড *
                </label>
                <input
                  id="admin_password"
                  type="password"
                  className="field-input"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  required
                  autoComplete={authStatus.hasAdmin ? 'current-password' : 'new-password'}
                  placeholder="কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড"
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={authSubmitting}
              >
                {authSubmitting
                  ? 'যাচাই হচ্ছে...'
                  : authStatus.hasAdmin
                  ? 'লগইন করুন'
                  : 'অ্যাডমিন অ্যাকাউন্ট তৈরি করুন'}
              </button>

              <Link href="/" className="btn btn-ghost btn-sm" style={{ alignSelf: 'center' }}>
                ওয়েবসাইটে ফিরে যান
              </Link>
            </form>
          )}
        </motion.div>
      </div>
    );
  }

  /* =====================
     AUTHENTICATED WORKSPACE
     ===================== */
  const metrics = overview?.metrics || {
    totalRevenue: 0,
    totalOrders: 0,
    pendingOrders: 0,
    totalProducts: 0,
    activeProducts: 0,
    totalCategories: 0,
    totalSubcategories: 0,
  };

  return (
    <div className="admin-shell">
      <div
        className={`admin-sidebar-backdrop ${sidebarOpen ? 'is-open' : ''}`}
        aria-hidden="true"
        onClick={() => setSidebarOpen(false)}
      />
      <aside
        id="admin-sidebar-drawer"
        className={`admin-sidebar ${sidebarOpen ? 'is-open' : ''}`}
        aria-label="অ্যাডমিন নেভিগেশন"
      >
        <div
          className={`admin-sidebar-brand ${
            settingsForm.logo_url && isSafeImageUrl(settingsForm.logo_url)
              ? 'has-custom-logo'
              : ''
          }`}
        >
          {settingsForm.logo_url && isSafeImageUrl(settingsForm.logo_url) ? (
            <span className="admin-sidebar-logo-plate">
              <ShimmerImage
                src={settingsForm.logo_url.trim()}
                alt={siteName}
                className="admin-sidebar-logo-full"
                referrerPolicy="no-referrer"
              />
            </span>
          ) : (
            <div className="admin-sidebar-brand-identity">
              <span className="brand-mark" aria-hidden="true">
                <Store size={17} />
              </span>
              <span className="admin-brand-text">{siteName}</span>
            </div>
          )}
          <button
            type="button"
            className="admin-sidebar-close"
            aria-label="মেনু বন্ধ করুন"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <nav className="admin-nav" aria-label="অ্যাডমিন মেনু">
          {ADMIN_NAV_ITEMS.map(({ key, label, Icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                className={`admin-nav-item ${active ? 'is-active' : ''}`}
                onClick={() => {
                  setActiveTab(key);
                  setSidebarOpen(false);
                }}
              >
                {active && (
                  <motion.span
                    layoutId="admin-nav-indicator"
                    className="admin-nav-indicator"
                    transition={SPRING_SNAPPY}
                  />
                )}
                <Icon size={17} aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="admin-sidebar-footer">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <span style={{ color: '#ffffff', fontWeight: 600 }}>
              {adminUser?.name || 'অ্যাডমিন'}
            </span>
            <Link
              href="/"
              style={{
                color: 'rgba(255,255,255,0.72)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '12.5px',
              }}
            >
              <span>ওয়েবসাইট দেখুন</span>
              <ExternalLink size={12} aria-hidden="true" />
            </Link>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            style={{
              backgroundColor: 'rgba(255,255,255,0.1)',
              color: '#ffffff',
              borderColor: 'rgba(255,255,255,0.18)',
            }}
            onClick={handleLogout}
          >
            <LogOut size={14} aria-hidden="true" />
            <span>লগআউট</span>
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="admin-menu-toggle"
              aria-label="অ্যাডমিন মেনু খুলুন"
              aria-expanded={sidebarOpen}
              aria-controls="admin-sidebar-drawer"
              onClick={() => setSidebarOpen((prev) => !prev)}
            >
              <Menu size={19} aria-hidden="true" />
            </button>
            <nav className="admin-breadcrumb" aria-label="পেজ ব্রেডক্রাম্ব">
              <button
                type="button"
                className="admin-breadcrumb-root"
                onClick={() => {
                  setActiveTab('overview');
                  setSidebarOpen(false);
                }}
              >
                <LayoutDashboard size={14} aria-hidden="true" />
                <span>অ্যাডমিন প্যানেল</span>
              </button>
              <ChevronRight size={15} className="admin-breadcrumb-sep" aria-hidden="true" />
              <motion.span
                key={activeTab}
                className="admin-breadcrumb-current"
                initial={{ opacity: 0, x: -4 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
              >
                {(() => {
                  const ActiveIcon = ADMIN_NAV_BY_KEY[activeTab]?.Icon || LayoutDashboard;
                  return <ActiveIcon size={14} aria-hidden="true" />;
                })()}
                <span>{TAB_LABELS[activeTab]}</span>
              </motion.span>
            </nav>
          </div>

          <div className="admin-topbar-actions">
            {activeTab === 'products' ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setEditingProduct(null);
                  setProductModalOpen(true);
                }}
              >
                <Plus size={15} aria-hidden="true" />
                <span>নতুন পণ্য যোগ করুন</span>
              </button>
            ) : (
              <Link href="/" className="btn btn-outline btn-sm">
                <ExternalLink size={14} aria-hidden="true" />
                <span>স্টোর দেখুন</span>
              </Link>
            )}
          </div>
        </header>

        <main className="admin-content">
          <AnimatePresence initial={false}>
            {toast.text && (
              <motion.div
                key={toast.text}
                className={`alert-box ${toast.type === 'error' ? 'is-error' : ''}`}
                role="status"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
              >
                {toast.text}
              </motion.div>
            )}
          </AnimatePresence>

          {loadingData && (
            <div className="admin-loader-card">
              <BrandLoader label="ড্যাশবোর্ডের তথ্য লোড হচ্ছে..." sublabel="অনুগ্রহ করে অপেক্ষা করুন" />
            </div>
          )}

          <AnimatePresence mode="wait">
          {!loadingData && (
          <motion.div
            key={activeTab}
            style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
          >

          {/* ================= OVERVIEW TAB ================= */}
          {activeTab === 'overview' && (
            <>
              <motion.div
                className="kpi-grid"
                variants={STAGGER_CONTAINER}
                initial="hidden"
                animate="show"
              >
                <motion.div variants={STAGGER_ITEM} className="kpi-card">
                  <p className="kpi-label">মোট অর্ডার মূল্য</p>
                  <p className="kpi-value tabular">
                    {formatCurrency(metrics.totalRevenue, currencySymbol)}
                  </p>
                  <p className="kpi-sub">বাতিল অর্ডার বাদে মোট হিসাব</p>
                </motion.div>
                <motion.div variants={STAGGER_ITEM} className="kpi-card">
                  <p className="kpi-label">মোট অর্ডার</p>
                  <p className="kpi-value tabular">{toBanglaDigits(metrics.totalOrders)}টি</p>
                  <p className="kpi-sub tabular">
                    অপেক্ষমাণ: {toBanglaDigits(metrics.pendingOrders)}টি
                  </p>
                </motion.div>
                <motion.div variants={STAGGER_ITEM} className="kpi-card">
                  <p className="kpi-label">মোট পণ্য</p>
                  <p className="kpi-value tabular">{toBanglaDigits(metrics.totalProducts)}টি</p>
                  <p className="kpi-sub tabular">
                    সক্রিয় পণ্য: {toBanglaDigits(metrics.activeProducts)}টি
                  </p>
                </motion.div>
                <motion.div variants={STAGGER_ITEM} className="kpi-card">
                  <p className="kpi-label">ক্যাটাগরি ও সাব-ক্যাটাগরি</p>
                  <p className="kpi-value tabular">
                    {toBanglaDigits(metrics.totalCategories)} /{' '}
                    {toBanglaDigits(metrics.totalSubcategories)}
                  </p>
                  <p className="kpi-sub">লোগোসহ সকল বিভাগ</p>
                </motion.div>
              </motion.div>

              <AdminOverviewInsights
                salesOrders={overview?.salesOrders || orders}
                lowStockProducts={overview?.lowStockProducts || []}
                lowStockThreshold={overview?.lowStockThreshold ?? 5}
                currencySymbol={currencySymbol}
                onManageProducts={() => setActiveTab('products')}
              />

              <section className="data-section">
                <div className="data-section-header">
                  <h2 className="data-section-title">সাম্প্রতিক অর্ডারসমূহ</h2>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setActiveTab('orders')}
                  >
                    সকল অর্ডার দেখুন
                  </button>
                </div>
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>অর্ডার নং</th>
                        <th>গ্রাহক</th>
                        <th>মোবাইল</th>
                        <th>তারিখ</th>
                        <th>অবস্থা</th>
                        <th className="is-right">মোট মূল্য</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(overview?.recentOrders || []).length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                            এখনো কোনো অর্ডার আসেনি।
                          </td>
                        </tr>
                      ) : (
                        (overview?.recentOrders || []).map((ord) => (
                          <tr key={ord.id}>
                            <td className="tabular" style={{ fontWeight: 600 }}>
                              {ord.order_number}
                            </td>
                            <td>{ord.customer_name}</td>
                            <td className="tabular">{ord.customer_phone}</td>
                            <td>{formatBanglaDate(ord.created_at)}</td>
                            <td>
                              <span className={`status-text status-${ord.status}`}>
                                {ORDER_STATUS_LABELS[ord.status] || ord.status}
                              </span>
                            </td>
                            <td className="is-right tabular" style={{ fontWeight: 600 }}>
                              {formatCurrency(ord.total, currencySymbol)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {/* ================= PRODUCTS TAB ================= */}
          {activeTab === 'products' && (
            <section className="data-section">
              <div className="data-section-header">
                <h2 className="data-section-title tabular">
                  সকল পণ্য ({toBanglaDigits(filteredProducts.length)}টি)
                </h2>
                <div className="search-box">
                  <Search size={15} className="search-box-icon" aria-hidden="true" />
                  <input
                    type="search"
                    className="search-input"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="নাম, কোড বা ক্যাটাগরি খুঁজুন..."
                  />
                </div>
              </div>

              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>পণ্য</th>
                      <th>কোড (SKU)</th>
                      <th>ক্যাটাগরি</th>
                      <th className="is-right">মূল্য</th>
                      <th className="is-right">স্টক</th>
                      <th>অবস্থা</th>
                      <th className="is-right">অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                          কোনো পণ্য পাওয়া যায়নি।
                        </td>
                      </tr>
                    ) : (
                      filteredProducts.map((p) => (
                        <tr key={p.id}>
                          <td>
                            <div className="table-product-cell">
                              <div className="table-thumb">
                                <ProductVisual product={p} compact sizes="48px" />
                              </div>
                              <span style={{ fontWeight: 600 }}>{p.name}</span>
                            </div>
                          </td>
                          <td className="tabular">{p.sku}</td>
                          <td>
                            {p.category_name}
                            {p.subcategory_name ? ` / ${p.subcategory_name}` : ''}
                          </td>
                          <td className="is-right tabular" style={{ fontWeight: 600 }}>
                            {formatCurrency(p.price, currencySymbol)}
                          </td>
                          <td className="is-right tabular">
                            {toBanglaDigits(p.stock)}টি
                          </td>
                          <td>
                            <span
                              className={`status-text ${
                                p.is_active ? 'status-confirmed' : 'status-cancelled'
                              }`}
                            >
                              {p.is_active ? 'সক্রিয়' : 'লুকানো'}
                            </span>
                          </td>
                          <td className="is-right">
                            <div
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                              }}
                            >
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => {
                                  setEditingProduct(p);
                                  setProductModalOpen(true);
                                }}
                                aria-label="সম্পাদনা"
                              >
                                <Edit2 size={13} aria-hidden="true" />
                                <span>সম্পাদনা</span>
                              </button>
                              {confirmDeleteProdId === p.id ? (
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => handleDeleteProduct(p.id)}
                                >
                                  নিশ্চিত মুছুন
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => setConfirmDeleteProdId(p.id)}
                                  aria-label="মুছে ফেলুন"
                                >
                                  <Trash2 size={13} aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ================= CATEGORIES & SUBCATEGORIES TAB ================= */}
          {activeTab === 'categories' && (
            <div className="admin-split-grid">
              {/* Category Form + List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <section className="data-section">
                  <div className="data-section-header">
                    <h2 className="data-section-title">
                      {editingCategoryId ? 'ক্যাটাগরি সম্পাদনা' : 'নতুন ক্যাটাগরি যোগ করুন'}
                    </h2>
                    {editingCategoryId && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={resetCategoryForm}
                      >
                        বাতিল
                      </button>
                    )}
                  </div>
                  <form onSubmit={handleSaveCategory} className="form-grid" style={{ padding: '20px' }}>
                    {editingCategoryIsSystem && (
                      <div className="alert-box" role="note" style={{ fontSize: '12.5px' }}>
                        “সকল ক্যাটাগরি” একটি সিস্টেম ক্যাটাগরি — এটির ছবি, নাম ও বিবরণ সম্পাদনা করতে পারবেন। এটি হোম পেজের ক্যাটাগরি সমূহে সবার প্রথমে দেখাবে, ক্লিক করলে <code>/products</code> পেজ খুলবে এবং এটি মুছে ফেলা যাবে না।
                      </div>
                    )}
                    <div className="form-row-2">
                      <div className="field-group">
                        <label htmlFor="cat_name" className="field-label">
                          ক্যাটাগরির নাম *
                        </label>
                        <input
                          id="cat_name"
                          type="text"
                          className="field-input"
                          value={catName}
                          onChange={(e) => {
                            const nextName = e.target.value;
                            setCatName(nextName);
                            if (!editingCategoryId && !catSlugTouched) {
                              const ascii = slugify(nextName);
                              setCatSlug(ascii.length >= 2 ? ascii : '');
                            }
                          }}
                          required
                          placeholder="যেমন: লাইটিং"
                        />
                      </div>
                      <div className="field-group">
                        <label htmlFor="cat_order" className="field-label">
                          ক্রম নম্বর
                        </label>
                        <input
                          id="cat_order"
                          type="number"
                          className="field-input tabular"
                          value={editingCategoryIsSystem ? '-1' : catOrder}
                          disabled={editingCategoryIsSystem}
                          onChange={(e) => setCatOrder(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="field-group">
                      <label htmlFor="cat_slug" className="field-label">
                        ইউআরএল স্লাগ (Slug — ইংরেজিতে) <span className="field-optional">(ঐচ্ছিক)</span>
                      </label>
                      <input
                        id="cat_slug"
                        type="text"
                        className="field-input"
                        value={editingCategoryIsSystem ? 'all-categories' : catSlug}
                        disabled={editingCategoryIsSystem}
                        onChange={(e) => {
                          setCatSlugTouched(true);
                          setCatSlug(e.target.value);
                        }}
                        placeholder="যেমন: lighting বা home-decor"
                      />
                      <span style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>
                        {editingCategoryIsSystem ? (
                          <>সিস্টেম ক্যাটাগরির লিংক সবসময় <code>/products</code> পেজে যাবে।</>
                        ) : editingCategoryId &&
                        hasNonAsciiChars(editingCategoryPrevSlug) &&
                        catSlug.trim() === editingCategoryPrevSlug ? (
                          <>আগের স্লাগটি বাংলায় আছে — চাইলে ইংরেজি স্লাগ দিন, অথবা রেখে দিলে আগের লিংক ঠিক রেখেই আপডেট সংরক্ষণ হবে।</>
                        ) : (
                          <>
                            লিংক:{' '}
                            <code>/categories/{slugify(catSlug) || 'auto-cat-slug'}</code> — খালি রাখলে
                            স্বয়ংক্রিয় ইংরেজি স্লাগ তৈরি হবে (বাংলা নাম স্লাগ হবে না)।
                          </>
                        )}
                      </span>
                    </div>

                    <div className="field-group">
                      <label htmlFor="cat_desc" className="field-label">
                        বিবরণ
                      </label>
                      <input
                        id="cat_desc"
                        type="text"
                        className="field-input"
                        value={catDesc}
                        onChange={(e) => setCatDesc(e.target.value)}
                        placeholder="ক্যাটাগরি সম্পর্কে সংক্ষিপ্ত বিবরণ"
                      />
                    </div>

                    <AdminImageUploadField
                      id="cat_logo_url"
                      label="ক্যাটাগরি ছবি"
                      target="category"
                      hint={catSlug || catName}
                      value={catLogoUrl}
                      onChange={setCatLogoUrl}
                      token={token}
                      previewVariant="square"
                      onUnauthorized={handleUnauthorized}
                      onOpenGitHubConfig={() => setActiveTab('github_image_config')}
                    />

                    {catFormError && (
                      <div className="alert-box is-error" role="alert">
                        {catFormError}
                      </div>
                    )}

                    <button type="submit" className="btn btn-primary" disabled={catSaving}>
                      {catSaving
                        ? 'সংরক্ষণ হচ্ছে...'
                        : editingCategoryId
                        ? 'ক্যাটাগরি আপডেট করুন'
                        : 'ক্যাটাগরি যোগ করুন'}
                    </button>
                  </form>
                </section>

                <section className="data-section">
                  <div className="data-section-header">
                    <h2 className="data-section-title tabular">
                      সকল ক্যাটাগরি ({toBanglaDigits(categories.length)}টি)
                    </h2>
                  </div>
                  <div className="subcategory-row-list">
                    {orderedAdminCategories.map((cat) => {
                      const isSystemCat = isSystemAllCategory(cat);
                      return (
                        <div key={cat.id} className="subcategory-row-item">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                            <CategoryLogo
                              icon={cat.logo_icon || (isSystemCat ? 'Grid' : 'Package')}
                              logoUrl={cat.logo_url}
                              name={cat.name}
                              size="sm"
                            />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <span>{cat.name}</span>
                                {isSystemCat && (
                                  <span
                                    style={{
                                      fontSize: '11px',
                                      fontWeight: 700,
                                      padding: '1px 7px',
                                      borderRadius: '999px',
                                      background: 'var(--accent-soft, #f7def2)',
                                      color: 'var(--accent-secondary, #52087f)',
                                      border: '1px solid var(--border-strong, #d9b3d4)',
                                    }}
                                  >
                                    সিস্টেম
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: '12.5px', color: 'var(--ink-muted)' }} className="tabular">
                                {isSystemCat ? (
                                  <>
                                    <code>/products</code> · মোট {toBanglaDigits(cat.product_count ?? 0)}টি পণ্য · মুছে ফেলা যাবে না
                                  </>
                                ) : (
                                  <>
                                    <code>/{cat.slug}</code> · {toBanglaDigits(cat.product_count ?? 0)}টি পণ্য ·{' '}
                                    {toBanglaDigits((cat.subcategories || []).length)}টি সাব-ক্যাটাগরি
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                          <div style={{ display: 'inline-flex', gap: '6px', flexShrink: 0, alignItems: 'center' }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => startEditCategory(cat)}
                            >
                              সম্পাদনা
                            </button>
                            {isSystemCat ? (
                              <span
                                className="btn btn-ghost btn-sm"
                                title="সিস্টেম ক্যাটাগরি মুছে ফেলা যাবে না"
                                aria-label="সিস্টেম ক্যাটাগরি — মুছে ফেলা যাবে না"
                                style={{ pointerEvents: 'none', opacity: 0.65 }}
                              >
                                <Lock size={13} aria-hidden="true" />
                              </span>
                            ) : confirmDeleteCatId === cat.id ? (
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => handleDeleteCategory(cat.id)}
                              >
                                নিশ্চিত
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => setConfirmDeleteCatId(cat.id)}
                                aria-label="মুছে ফেলুন"
                              >
                                <Trash2 size={13} aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* Subcategory Form + List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <section className="data-section">
                  <div className="data-section-header">
                    <h2 className="data-section-title">
                      {editingSubId ? 'সাব-ক্যাটাগরি সম্পাদনা' : 'নতুন সাব-ক্যাটাগরি যোগ করুন'}
                    </h2>
                    {editingSubId && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={resetSubcategoryForm}
                      >
                        বাতিল
                      </button>
                    )}
                  </div>
                  <form onSubmit={handleSaveSubcategory} className="form-grid" style={{ padding: '20px' }}>
                    <div className="form-row-2">
                      <div className="field-group">
                        <label htmlFor="sub_parent" className="field-label">
                          মূল ক্যাটাগরি *
                        </label>
                        <select
                          id="sub_parent"
                          className="field-select"
                          value={subCatId}
                          onChange={(e) => setSubCatId(e.target.value)}
                          required
                        >
                          {assignableCategories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="field-group">
                        <label htmlFor="sub_name" className="field-label">
                          সাব-ক্যাটাগরির নাম *
                        </label>
                        <input
                          id="sub_name"
                          type="text"
                          className="field-input"
                          value={subName}
                          onChange={(e) => {
                            const nextName = e.target.value;
                            setSubName(nextName);
                            if (!editingSubId && !subSlugTouched) {
                              const ascii = slugify(nextName);
                              setSubSlug(ascii.length >= 2 ? ascii : '');
                            }
                          }}
                          required
                          placeholder="যেমন: টেবিল ল্যাম্প"
                        />
                      </div>
                    </div>

                    <div className="field-group">
                      <label htmlFor="sub_slug" className="field-label">
                        ইউআরএল স্লাগ (Slug — ইংরেজিতে) <span className="field-optional">(ঐচ্ছিক)</span>
                      </label>
                      <input
                        id="sub_slug"
                        type="text"
                        className="field-input"
                        value={subSlug}
                        onChange={(e) => {
                          setSubSlugTouched(true);
                          setSubSlug(e.target.value);
                        }}
                        placeholder="যেমন: table-lamp"
                      />
                      <span style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>
                        {editingSubId &&
                        hasNonAsciiChars(editingSubPrevSlug) &&
                        subSlug.trim() === editingSubPrevSlug ? (
                          <>আগের স্লাগটি বাংলায় আছে — চাইলে ইংরেজি স্লাগ দিন, অথবা রেখে দিলে আগের লিংক ঠিক রেখেই আপডেট সংরক্ষণ হবে।</>
                        ) : (
                          <>
                            লিংক:{' '}
                            <code>?sub={slugify(subSlug) || 'auto-sub-slug'}</code> — খালি রাখলে
                            স্বয়ংক্রিয় ইংরেজি স্লাগ তৈরি হবে (বাংলা নাম স্লাগ হবে না)।
                          </>
                        )}
                      </span>
                    </div>

                    <AdminImageUploadField
                      id="sub_logo_url"
                      label="সাব-ক্যাটাগরি ছবি"
                      target="subcategory"
                      hint={subSlug || subName}
                      value={subLogoUrl}
                      onChange={setSubLogoUrl}
                      token={token}
                      previewVariant="square"
                      onUnauthorized={handleUnauthorized}
                      onOpenGitHubConfig={() => setActiveTab('github_image_config')}
                    />

                    {subFormError && (
                      <div className="alert-box is-error" role="alert">
                        {subFormError}
                      </div>
                    )}

                    <button type="submit" className="btn btn-primary" disabled={subSaving}>
                      {subSaving
                        ? 'সংরক্ষণ হচ্ছে...'
                        : editingSubId
                        ? 'সাব-ক্যাটাগরি আপডেট করুন'
                        : 'সাব-ক্যাটাগরি যোগ করুন'}
                    </button>
                  </form>
                </section>

                <section className="data-section">
                  <div className="data-section-header">
                    <h2 className="data-section-title">সকল সাব-ক্যাটাগরি</h2>
                  </div>
                  <div className="subcategory-row-list">
                    {categories.flatMap((cat) =>
                      (cat.subcategories || []).map((sub) => (
                        <div key={sub.id} className="subcategory-row-item">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                            <CategoryLogo
                              icon={sub.logo_icon}
                              logoUrl={sub.logo_url}
                              name={sub.name}
                              size="sm"
                            />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 600 }}>{sub.name}</div>
                              <div style={{ fontSize: '12.5px', color: 'var(--ink-muted)' }}>
                                <code>/{sub.slug}</code> · {cat.name} ·{' '}
                                <span className="tabular">
                                  {toBanglaDigits(sub.product_count ?? 0)}টি পণ্য
                                </span>
                              </div>
                            </div>
                          </div>
                          <div style={{ display: 'inline-flex', gap: '6px', flexShrink: 0 }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => startEditSubcategory(sub)}
                            >
                              সম্পাদনা
                            </button>
                            {confirmDeleteSubId === sub.id ? (
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => handleDeleteSubcategory(sub.id)}
                              >
                                নিশ্চিত
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => setConfirmDeleteSubId(sub.id)}
                                aria-label="মুছে ফেলুন"
                              >
                                <Trash2 size={13} aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* ================= ORDERS TAB ================= */}
          {activeTab === 'orders' && (
            <section className="data-section">
              <div className="data-section-header">
                <h2 className="data-section-title tabular">
                  অর্ডার তালিকা ({toBanglaDigits(filteredOrders.length)}টি)
                </h2>
                <div className="orders-header-controls">
                  <div className="category-tabs">
                    <button
                      type="button"
                      className={`category-tab ${orderStatusFilter === 'all' ? 'is-active' : ''}`}
                      onClick={() => setOrderStatusFilter('all')}
                    >
                      সকল
                    </button>
                    {ORDER_STATUSES.map((st) => (
                      <button
                        key={st}
                        type="button"
                        className={`category-tab ${orderStatusFilter === st ? 'is-active' : ''}`}
                        onClick={() => setOrderStatusFilter(st)}
                      >
                        {ORDER_STATUS_LABELS[st]}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={filteredOrders.length === 0}
                    onClick={() => {
                      const csv = buildOrdersCsv(filteredOrders);
                      const stamp = new Date().toISOString().slice(0, 10);
                      downloadCsvFile(`orders-${stamp}.csv`, csv);
                      showToast('ok', 'অর্ডার তালিকা CSV হিসেবে ডাউনলোড হয়েছে।');
                    }}
                  >
                    <Download size={14} aria-hidden="true" />
                    <span>CSV ডাউনলোড</span>
                  </button>
                </div>
              </div>

              <AnimatePresence>
                {selectedOrderIds.length > 0 && (
                  <motion.div
                    className="bulk-action-bar"
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
                  >
                    <span className="tabular" style={{ fontWeight: 700, fontSize: '13px' }}>
                      {toBanglaDigits(selectedOrderIds.length)}টি অর্ডার নির্বাচিত
                    </span>
                    <div className="bulk-action-controls">
                      <select
                        className="select-input"
                        style={{ height: '34px', fontSize: '13px', minWidth: '150px' }}
                        value={bulkStatus}
                        aria-label="বাল্ক স্ট্যাটাস নির্বাচন"
                        onChange={(e) => setBulkStatus(e.target.value)}
                      >
                        <option value="">স্ট্যাটাস পরিবর্তন করুন</option>
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {ORDER_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        className="field-input"
                        style={{ height: '34px', fontSize: '13px', minWidth: '210px' }}
                        value={bulkCourierNote}
                        onChange={(e) => setBulkCourierNote(e.target.value)}
                        placeholder="কুরিয়ার / ট্র্যাকিং নোট (ঐচ্ছিক)"
                        maxLength={400}
                      />
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={bulkSaving}
                        onClick={handleBulkOrdersUpdate}
                      >
                        {bulkSaving ? 'আপডেট হচ্ছে...' : 'একসাথে আপডেট করুন'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={bulkSaving}
                        onClick={() => setSelectedOrderIds([])}
                      >
                        বাতিল
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: '40px' }}>
                        <input
                          type="checkbox"
                          aria-label="সকল অর্ডার নির্বাচন করুন"
                          checked={
                            filteredOrders.length > 0 &&
                            filteredOrders.every((ord) => selectedOrderIds.includes(ord.id))
                          }
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedOrderIds(filteredOrders.map((ord) => ord.id));
                            } else {
                              setSelectedOrderIds([]);
                            }
                          }}
                        />
                      </th>
                      <th>অর্ডার নং</th>
                      <th>গ্রাহকের নাম</th>
                      <th>মোবাইল</th>
                      <th>তারিখ</th>
                      <th className="is-right">মোট মূল্য</th>
                      <th>অর্ডার স্ট্যাটাস</th>
                      <th className="is-right">বিবরণ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                          এই স্ট্যাটাসে কোনো অর্ডার নেই।
                        </td>
                      </tr>
                    ) : (
                      filteredOrders.map((ord) => {
                        const isExpanded = expandedOrderId === ord.id;
                        const isSelected = selectedOrderIds.includes(ord.id);
                        return (
                          <OrderRowGroup
                            key={ord.id}
                            order={ord}
                            isExpanded={isExpanded}
                            isSelected={isSelected}
                            currencySymbol={currencySymbol}
                            updating={updatingOrderId === ord.id}
                            onToggleSelect={() =>
                              setSelectedOrderIds((curr) =>
                                curr.includes(ord.id)
                                  ? curr.filter((x) => x !== ord.id)
                                  : [...curr, ord.id]
                              )
                            }
                            onToggle={() => setExpandedOrderId(isExpanded ? null : ord.id)}
                            onStatusChange={(next) => handleOrderStatusChange(ord.id, next)}
                            onSaveCourierNote={(note) => handleOrderNoteSave(ord.id, note)}
                            onPrintInvoice={() => setInvoiceOrder(ord)}
                          />
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ================= COUPONS TAB ================= */}
          {activeTab === 'coupons' && (
            <AdminCouponsTab
              token={token}
              currencySymbol={currencySymbol}
              showToast={showToast}
              onUnauthorized={handleUnauthorized}
            />
          )}

          {/* ================= REVIEWS TAB ================= */}
          {activeTab === 'reviews' && (
            <AdminReviewsTab
              reviewData={reviewData}
              deletingReviewId={deletingReviewId}
              onDeleteReview={handleDeleteReview}
            />
          )}

          {/* ================= SLIDERS TAB ================= */}
          {activeTab === 'sliders' && (
            <HeroSlidesTabView
              slides={heroSlides}
              products={products}
              token={token}
              editingSlideId={editingSlideId}
              imageUrl={slideImageUrl}
              productId={slideProductId}
              order={slideOrder}
              saving={slideSaving}
              confirmDeleteId={confirmDeleteSlideId}
              onChangeImageUrl={setSlideImageUrl}
              onChangeProductId={setSlideProductId}
              onChangeOrder={setSlideOrder}
              onSave={handleSaveSlide}
              onReset={() => resetSlideForm(heroSlides.length)}
              onEdit={startEditSlide}
              onConfirmDelete={setConfirmDeleteSlideId}
              onDelete={handleDeleteSlide}
              onUnauthorized={handleUnauthorized}
              onOpenGitHubConfig={() => setActiveTab('github_image_config')}
            />
          )}

          {/* ================= REFERRALS TAB ================= */}
          {activeTab === 'referrals' && (
            <ReferralTabView
              referralData={referralData}
              currencySymbol={currencySymbol}
              refOrderTaka={refOrderTaka}
              refCommTaka={refCommTaka}
              refRuleSaving={refRuleSaving}
              onChangeRefOrderTaka={setRefOrderTaka}
              onChangeRefCommTaka={setRefCommTaka}
              onSaveRule={handleSaveReferralRule}
              expandedRefNumber={expandedRefNumber}
              onToggleExpand={(num) =>
                setExpandedRefNumber((curr) => (curr === num ? '' : num))
              }
              onOpenPayout={openPayoutModal}
              confirmDeletePayoutId={confirmDeletePayoutId}
              onConfirmDeletePayout={setConfirmDeletePayoutId}
              onDeletePayout={handleDeletePayout}
              onExportCsv={() => {
                const csv = buildReferralsCsv(referralData.rows || []);
                const stamp = new Date().toISOString().slice(0, 10);
                downloadCsvFile(`referrals-${stamp}.csv`, csv);
                showToast('ok', 'রেফারেল ও পেমেন্ট তালিকা CSV হিসেবে ডাউনলোড হয়েছে।');
              }}
            />
          )}

          {/* ================= SETTINGS TAB ================= */}
          {activeTab === 'settings' && (
            <form onSubmit={handleSaveSettings} className="data-section">
              <div className="data-section-header">
                <div>
                  <h2 className="data-section-title">ওয়েবসাইট সেটিংস ও কনটেন্ট ব্যবস্থাপনা</h2>
                  <p className="section-meta" style={{ fontSize: '13.5px' }}>
                    ওয়েবসাইটের নাম, শিরোনাম, হেডার মেনু ও ফুটার এখান থেকে পরিবর্তন করুন
                  </p>
                </div>
                <button type="submit" className="btn btn-primary btn-sm" disabled={settingsSaving}>
                  {settingsSaving ? 'সংরক্ষণ হচ্ছে...' : 'সকল সেটিংস সংরক্ষণ করুন'}
                </button>
              </div>

              <div className="settings-group">
                <h3 className="settings-group-title">ওয়েবসাইট পরিচিতি</h3>
                <div className="form-row-2">
                  <div className="field-group">
                    <label htmlFor="set_site_name" className="field-label">
                      ওয়েবসাইটের নাম *
                    </label>
                    <input
                      id="set_site_name"
                      type="text"
                      className="field-input"
                      value={settingsForm.site_name || ''}
                      onChange={(e) => updateSettingField('site_name', e.target.value)}
                      required
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="set_currency" className="field-label">
                      মুদ্রার প্রতীক
                    </label>
                    <input
                      id="set_currency"
                      type="text"
                      className="field-input"
                      value={settingsForm.currency_symbol || '৳'}
                      onChange={(e) => updateSettingField('currency_symbol', e.target.value)}
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label htmlFor="set_site_title" className="field-label">
                    ব্রাউজার টাইটেল *
                  </label>
                  <input
                    id="set_site_title"
                    type="text"
                    className="field-input"
                    value={settingsForm.site_title || ''}
                    onChange={(e) => updateSettingField('site_title', e.target.value)}
                    required
                  />
                </div>

                <div className="field-group">
                  <label htmlFor="set_site_desc" className="field-label">
                    ওয়েবসাইট বিবরণ
                  </label>
                  <textarea
                    id="set_site_desc"
                    className="field-textarea"
                    value={settingsForm.site_description || ''}
                    onChange={(e) => updateSettingField('site_description', e.target.value)}
                  />
                </div>
              </div>

              <div className="settings-group">
                <h3 className="settings-group-title">ব্র্যান্ডিং, লোগো ও সোশ্যাল প্রিভিউ</h3>
                <div className="form-row-2">
                  <AdminImageUploadField
                    id="set_logo_url"
                    label="ওয়েবসাইট লোগো"
                    target="logo"
                    hint={settingsForm.site_name || 'site-logo'}
                    value={settingsForm.logo_url || ''}
                    onChange={(nextUrl) => updateSettingField('logo_url', nextUrl)}
                    token={token}
                    previewVariant="logo"
                    helperText="হেডার, ফুটার, অ্যাডমিন সাইডবার ও চালানে এই লোগো প্রদর্শিত হবে। ছবি আপলোডের পর উপরে সেটিংস সংরক্ষণ করুন।"
                    onUnauthorized={handleUnauthorized}
                    onOpenGitHubConfig={() => setActiveTab('github_image_config')}
                  />

                  <AdminImageUploadField
                    id="set_favicon_url"
                    label="ফ্যাভিকন আইকন"
                    target="favicon"
                    hint="site-favicon"
                    value={settingsForm.favicon_url || ''}
                    onChange={(nextUrl) => updateSettingField('favicon_url', nextUrl)}
                    token={token}
                    previewVariant="favicon"
                    helperText="ব্রাউজার ট্যাবের আইকন হিসেবে ব্যবহৃত হবে (বর্গাকার ছবি উত্তম)।"
                    onUnauthorized={handleUnauthorized}
                    onOpenGitHubConfig={() => setActiveTab('github_image_config')}
                  />
                </div>

                <AdminImageUploadField
                  id="set_social_preview_url"
                  label="সোশ্যাল প্রিভিউ ব্যানার (OG Image)"
                  target="social_banner"
                  hint="social-banner"
                  value={settingsForm.social_preview_url || ''}
                  onChange={(nextUrl) => updateSettingField('social_preview_url', nextUrl)}
                  token={token}
                  previewVariant="banner"
                  helperText="ফেসবুক, হোয়াটসঅ্যাপ বা মেসেঞ্জারে ওয়েবসাইটের লিংক শেয়ার করলে এই ব্যানার প্রিভিউ হিসেবে দেখাবে (১২০০×৬৩০ রেকমেন্ডেড)।"
                  onUnauthorized={handleUnauthorized}
                  onOpenGitHubConfig={() => setActiveTab('github_image_config')}
                />
              </div>

              <div className="settings-group">
                <h3 className="settings-group-title">হেডার ও নেভিগেশন ব্যবস্থাপনা</h3>
                <div className="form-row-2">
                  <div className="field-group">
                    <label htmlFor="set_announcement" className="field-label">
                      উপরের ঘোষণা বার
                    </label>
                    <input
                      id="set_announcement"
                      type="text"
                      className="field-input"
                      value={settingsForm.header_announcement || ''}
                      onChange={(e) => updateSettingField('header_announcement', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="set_cta_label" className="field-label">
                      ব্যাগ বাটনের লেখা
                    </label>
                    <input
                      id="set_cta_label"
                      type="text"
                      className="field-input"
                      value={settingsForm.header_cta_label || ''}
                      onChange={(e) => updateSettingField('header_cta_label', e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-row-2">
                  <div className="field-group">
                    <label htmlFor="set_nav_home" className="field-label">
                      হোম মেনুর নাম
                    </label>
                    <input
                      id="set_nav_home"
                      type="text"
                      className="field-input"
                      value={settingsForm.nav_home_label || ''}
                      onChange={(e) => updateSettingField('nav_home_label', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="set_nav_checkout" className="field-label">
                      চেকআউট মেনুর নাম
                    </label>
                    <input
                      id="set_nav_checkout"
                      type="text"
                      className="field-input"
                      value={settingsForm.nav_checkout_label || ''}
                      onChange={(e) => updateSettingField('nav_checkout_label', e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-row-2">
                  <div className="field-group">
                    <label htmlFor="set_nav_track" className="field-label">
                      আমার অর্ডার মেনুর নাম
                    </label>
                    <input
                      id="set_nav_track"
                      type="text"
                      className="field-input"
                      value={settingsForm.nav_track_label || ''}
                      onChange={(e) => updateSettingField('nav_track_label', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="set_nav_referral" className="field-label">
                      আমার রেফার মেনুর নাম
                    </label>
                    <input
                      id="set_nav_referral"
                      type="text"
                      className="field-input"
                      value={settingsForm.nav_referral_label || ''}
                      onChange={(e) => updateSettingField('nav_referral_label', e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={settingsForm.show_announcement !== false}
                      onChange={(e) => updateSettingField('show_announcement', e.target.checked)}
                    />
                    <span>ঘোষণা বার দেখান</span>
                  </label>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={settingsForm.show_checkout_link !== false}
                      onChange={(e) => updateSettingField('show_checkout_link', e.target.checked)}
                    />
                    <span>চেকআউট লিঙ্ক দেখান</span>
                  </label>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={settingsForm.show_track_link !== false}
                      onChange={(e) => updateSettingField('show_track_link', e.target.checked)}
                    />
                    <span>আমার অর্ডার লিঙ্ক দেখান</span>
                  </label>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={settingsForm.show_referral_link !== false}
                      onChange={(e) => updateSettingField('show_referral_link', e.target.checked)}
                    />
                    <span>আমার রেফার লিঙ্ক দেখান</span>
                  </label>
                </div>

                <div
                  style={{
                    marginTop: '14px',
                    paddingTop: '14px',
                    borderTop: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                    <strong style={{ fontSize: '14px', color: 'var(--accent-secondary)' }}>
                      ব্যানারের নিচের মার্কি (স্ক্রলিং) বার
                    </strong>
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={settingsForm.marquee_enabled !== false}
                        onChange={(e) => updateSettingField('marquee_enabled', e.target.checked)}
                      />
                      <span>মার্কি বার দেখান</span>
                    </label>
                  </div>
                  <div className="form-row-2">
                    <div className="field-group">
                      <label htmlFor="set_marquee_text" className="field-label">
                        মার্কি বারের লেখা
                      </label>
                      <input
                        id="set_marquee_text"
                        type="text"
                        className="field-input"
                        value={settingsForm.marquee_text || ''}
                        onChange={(e) => updateSettingField('marquee_text', e.target.value)}
                        placeholder="যেমন: রেফার করে আয় করুন বিশেষ % কমিশন! বিস্তারিত জানতে ক্লিক করুন →"
                      />
                    </div>
                    <div className="field-group">
                      <label htmlFor="set_marquee_url" className="field-label">
                        ক্লিক করলে যে লিংকে যাবে <span className="field-optional">(ঐচ্ছিক)</span>
                      </label>
                      <input
                        id="set_marquee_url"
                        type="text"
                        className="field-input"
                        value={settingsForm.marquee_url || ''}
                        onChange={(e) => updateSettingField('marquee_url', e.target.value)}
                        placeholder="/offers-guide অথবা https://..."
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="settings-group" style={{ borderBottom: 'none' }}>
                <h3 className="settings-group-title">ফুটার ও যোগাযোগ ব্যবস্থাপনা</h3>
                <div className="field-group">
                  <label htmlFor="set_footer_about" className="field-label">
                    ফুটার পরিচিতি লেখা
                  </label>
                  <textarea
                    id="set_footer_about"
                    className="field-textarea"
                    value={settingsForm.footer_about || ''}
                    onChange={(e) => updateSettingField('footer_about', e.target.value)}
                  />
                </div>

                <div className="form-row-2">
                  <div className="field-group">
                    <label htmlFor="set_phone" className="field-label">
                      যোগাযোগের ফোন নম্বর
                    </label>
                    <input
                      id="set_phone"
                      type="text"
                      className="field-input tabular"
                      value={settingsForm.contact_phone || ''}
                      onChange={(e) => updateSettingField('contact_phone', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="set_address" className="field-label">
                      ঠিকানা
                    </label>
                    <input
                      id="set_address"
                      type="text"
                      className="field-input"
                      value={settingsForm.contact_address || ''}
                      onChange={(e) => updateSettingField('contact_address', e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-row-2">
                  <div className="field-group">
                    <label htmlFor="set_delivery_charge" className="field-label">
                      ডেলিভারি চার্জ ({currencySymbol})
                    </label>
                    <input
                      id="set_delivery_charge"
                      type="number"
                      min="0"
                      step="0.01"
                      className="field-input tabular"
                      value={deliveryChargeTaka}
                      onChange={(e) => setDeliveryChargeTaka(e.target.value)}
                      placeholder="০ লিখলে ফ্রি ডেলিভারি"
                    />
                    <span className="field-optional" style={{ fontSize: '12px' }}>
                      {Number(deliveryChargeTaka) === 0
                        ? 'বর্তমানে ফ্রি ডেলিভারি চালু রয়েছে।'
                        : `প্রতি অর্ডারে ${formatCurrency(
                            Number(deliveryChargeTaka) || 0,
                            currencySymbol
                          )} ডেলিভারি চার্জ যুক্ত হবে।`}
                    </span>
                  </div>
                  <div className="field-group">
                    <label htmlFor="set_whatsapp" className="field-label">
                      হোয়াটসঅ্যাপ নম্বর
                    </label>
                    <input
                      id="set_whatsapp"
                      type="text"
                      className="field-input tabular"
                      value={settingsForm.whatsapp_number || ''}
                      onChange={(e) => updateSettingField('whatsapp_number', e.target.value)}
                      placeholder="017XXXXXXXX"
                    />
                    <span className="field-optional" style={{ fontSize: '12px' }}>
                      সব সোশ্যাল লিংক ও ফ্লোটিং আইকন এখন &ldquo;সোশ্যাল লিংক&rdquo; ট্যাব থেকে পরিচালনা করুন।
                    </span>
                  </div>
                </div>

                <div className="field-group">
                  <label htmlFor="set_delivery_note" className="field-label">
                    ডেলিভারি সময়সূচি ও নোট
                  </label>
                  <input
                    id="set_delivery_note"
                    type="text"
                    className="field-input"
                    value={settingsForm.delivery_note || ''}
                    onChange={(e) => updateSettingField('delivery_note', e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label htmlFor="set_copyright" className="field-label">
                    কপিরাইট লেখা
                  </label>
                  <input
                    id="set_copyright"
                    type="text"
                    className="field-input"
                    value={settingsForm.footer_copyright || ''}
                    onChange={(e) => updateSettingField('footer_copyright', e.target.value)}
                  />
                </div>
              </div>
            </form>
          )}

          {/* ================= FLASH SALE TAB ================= */}
          {activeTab === 'flash_sale' && (
            <AdminFlashSaleTab
              token={token}
              initialSettings={settingsForm}
              showToast={showToast}
              onUnauthorized={handleUnauthorized}
              onSaved={(nextSettings) => setSettingsForm(nextSettings)}
            />
          )}

          {/* ================= SOCIAL LINKS TAB ================= */}
          {activeTab === 'social' && (
            <AdminSocialLinksTab
              token={token}
              showToast={showToast}
              onUnauthorized={handleUnauthorized}
              onOpenGitHubConfig={() => setActiveTab('github_image_config')}
            />
          )}

          {/* ================= OFFERS GUIDE TAB ================= */}
          {activeTab === 'offers_guide' && (
            <AdminOffersGuideTab
              token={token}
              initialSettings={settingsForm}
              showToast={showToast}
              onUnauthorized={handleUnauthorized}
              onSaved={(nextSettings) => setSettingsForm(nextSettings)}
            />
          )}

          {/* ================= PRIVACY POLICY TAB ================= */}
          {activeTab === 'privacy' && (
            <AdminPrivacyTab
              token={token}
              initialContent={settingsForm.privacy_policy || ''}
              showToast={showToast}
              onUnauthorized={handleUnauthorized}
              onSaved={(nextSettings) => setSettingsForm(nextSettings)}
            />
          )}

          {/* ================= GITHUB IMAGE CONFIG TAB ================= */}
          {activeTab === 'github_image_config' && (
            <AdminGitHubImageConfigTab
              key={githubImageConfig?.updated_at || 'gh-init'}
              token={token}
              initialConfig={githubImageConfig}
              onConfigUpdated={setGithubImageConfig}
              showToast={showToast}
              onUnauthorized={handleUnauthorized}
            />
          )}

          {/* ================= PROFILE TAB ================= */}
          {activeTab === 'profile' && (
            <section className="data-section" style={{ maxWidth: '680px' }}>
              <div className="data-section-header">
                <div>
                  <h2 className="data-section-title">অ্যাডমিন প্রোফাইল ও নিরাপত্তা</h2>
                  <p className="section-meta" style={{ fontSize: '13.5px' }}>
                    আপনার নাম, মোবাইল নম্বর এবং লগইন পাসওয়ার্ড এখান থেকে পরিবর্তন করুন
                  </p>
                </div>
              </div>
              <form onSubmit={handleSaveProfile} className="form-grid" style={{ padding: '22px' }}>
                <div className="form-row-2">
                  <div className="field-group">
                    <label htmlFor="prof_name" className="field-label">
                      পূর্ণ নাম *
                    </label>
                    <input
                      id="prof_name"
                      type="text"
                      className="field-input"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="prof_username" className="field-label">
                      ইউজারনেম (অপরিবর্তনীয়)
                    </label>
                    <input
                      id="prof_username"
                      type="text"
                      className="field-input"
                      value={profileUsername}
                      disabled
                      style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-muted)' }}
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label htmlFor="prof_phone" className="field-label">
                    মোবাইল নম্বর
                  </label>
                  <input
                    id="prof_phone"
                    type="tel"
                    className="field-input tabular"
                    value={profilePhone}
                    onChange={(e) => setProfilePhone(e.target.value)}
                    placeholder="যেমন: ০১৭১১-১২৩৪৫৬"
                  />
                </div>

                <div
                  style={{
                    borderTop: '1px solid var(--border-subtle)',
                    paddingTop: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px',
                  }}
                >
                  <h3 className="settings-group-title" style={{ fontSize: '15px' }}>
                    পাসওয়ার্ড পরিবর্তন <span className="field-optional">(ঐচ্ছিক)</span>
                  </h3>
                  <div className="field-group">
                    <label htmlFor="prof_current_pw" className="field-label">
                      বর্তমান পাসওয়ার্ড
                    </label>
                    <input
                      id="prof_current_pw"
                      type="password"
                      className="field-input"
                      value={profileCurrentPw}
                      onChange={(e) => setProfileCurrentPw(e.target.value)}
                      autoComplete="current-password"
                      placeholder="পাসওয়ার্ড পরিবর্তন করতে বর্তমান পাসওয়ার্ড দিন"
                    />
                  </div>
                  <div className="form-row-2">
                    <div className="field-group">
                      <label htmlFor="prof_new_pw" className="field-label">
                        নতুন পাসওয়ার্ড
                      </label>
                      <input
                        id="prof_new_pw"
                        type="password"
                        className="field-input"
                        value={profileNewPw}
                        onChange={(e) => setProfileNewPw(e.target.value)}
                        autoComplete="new-password"
                        placeholder="কমপক্ষে ৬ অক্ষর"
                      />
                    </div>
                    <div className="field-group">
                      <label htmlFor="prof_confirm_pw" className="field-label">
                        নতুন পাসওয়ার্ড নিশ্চিত করুন
                      </label>
                      <input
                        id="prof_confirm_pw"
                        type="password"
                        className="field-input"
                        value={profileConfirmPw}
                        onChange={(e) => setProfileConfirmPw(e.target.value)}
                        autoComplete="new-password"
                        placeholder="পুনরায় নতুন পাসওয়ার্ড লিখুন"
                      />
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn btn-primary" disabled={profileSaving}>
                    {profileSaving ? 'আপডেট হচ্ছে...' : 'প্রোফাইল সংরক্ষণ করুন'}
                  </button>
                </div>
              </form>
            </section>
          )}
          </motion.div>
          )}
          </AnimatePresence>
        </main>
      </div>

      <AnimatePresence>
        {productModalOpen && (
          <AdminProductModal
            key={editingProduct?.id ? `edit-${editingProduct.id}` : 'new-product'}
            product={editingProduct}
            categories={assignableCategories}
            token={token}
            currencySymbol={currencySymbol}
            onClose={() => {
              setProductModalOpen(false);
              setEditingProduct(null);
            }}
            onSaved={async () => {
              setProductModalOpen(false);
              setEditingProduct(null);
              showToast('ok', 'পণ্য সফলভাবে সংরক্ষণ করা হয়েছে।');
              await refreshDashboardData();
            }}
            onUnauthorized={(msg) => {
              setProductModalOpen(false);
              setEditingProduct(null);
              handleUnauthorized(msg);
            }}
            onOpenGitHubConfig={() => {
              setProductModalOpen(false);
              setEditingProduct(null);
              setActiveTab('github_image_config');
            }}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {invoiceOrder && (
          <AdminInvoiceModal
            key={invoiceOrder.id || invoiceOrder.order_number}
            order={invoiceOrder}
            settings={settingsForm}
            currencySymbol={currencySymbol}
            onClose={() => setInvoiceOrder(null)}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {payoutModalRow && (
          <ReferralPayoutModal
            key={payoutModalRow.referral_number}
            row={payoutModalRow}
            rule={referralData.rule}
            currencySymbol={currencySymbol}
            amountTaka={payoutAmountTaka}
            paymentMethod={payoutMethod}
            couponCode={payoutCouponCode}
            note={payoutNote}
            saving={payoutSaving}
            onChangeAmount={setPayoutAmountTaka}
            onChangeMethod={setPayoutMethod}
            onChangeCouponCode={setPayoutCouponCode}
            onChangeNote={setPayoutNote}
            onClose={() => setPayoutModalRow(null)}
            onSubmit={handleSubmitPayout}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function HeroSlidesTabView({
  slides,
  products,
  token,
  editingSlideId,
  imageUrl,
  productId,
  order,
  saving,
  confirmDeleteId,
  onChangeImageUrl,
  onChangeProductId,
  onChangeOrder,
  onSave,
  onReset,
  onEdit,
  onConfirmDelete,
  onDelete,
  onUnauthorized,
  onOpenGitHubConfig,
}) {
  const previewSrc = imageUrl.trim();
  const safePreview = Boolean(previewSrc) && isSafeImageUrl(previewSrc);
  const selectedProduct = products.find((p) => String(p.id) === String(productId)) || null;

  return (
    <div className="admin-split-grid">
      <section className="data-section">
        <div className="data-section-header">
          <div>
            <h2 className="data-section-title">
              {editingSlideId ? 'স্লাইডার ব্যানার সম্পাদনা' : 'নতুন স্লাইডার ব্যানার যোগ করুন'}
            </h2>
            <p className="section-meta" style={{ fontSize: '13.5px' }}>
              ফুল-উইডথ ব্যানারে ছবির সাথে পছন্দের পণ্য যুক্ত করুন। ক্রেতা &ldquo;দেখুন&rdquo; বাটনে ক্লিক করলে সরাসরি সেই পণ্যের পেজ খুলবে।
            </p>
          </div>
        </div>

        <form onSubmit={onSave} className="form-grid" style={{ padding: '20px' }}>
          <AdminImageUploadField
            id="slide_image_url"
            label="স্লাইডার ব্যানার ছবি"
            required
            target="slider"
            hint={selectedProduct?.slug || selectedProduct?.name || 'hero-slide'}
            value={imageUrl}
            onChange={onChangeImageUrl}
            token={token}
            previewVariant="wide"
            allowClear={!editingSlideId}
            helperText="আড়াআড়ি (১৬:৯ বা ১৯২০×৯০০) ছবি আপলোড করলে ব্যানারে সুন্দর দেখাবে।"
            onUnauthorized={onUnauthorized}
            onOpenGitHubConfig={onOpenGitHubConfig}
          />

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="slide_product_id" className="field-label">
                পণ্য নির্বাচন করুন *
              </label>
              <select
                id="slide_product_id"
                className="field-select"
                value={productId}
                onChange={(e) => onChangeProductId(e.target.value)}
                required
              >
                <option value="">পণ্য বাছাই করুন...</option>
                {products.map((prod) => (
                  <option key={prod.id} value={String(prod.id)}>
                    {prod.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label htmlFor="slide_order" className="field-label">
                ক্রম নম্বর
              </label>
              <input
                id="slide_order"
                type="number"
                className="field-input tabular"
                value={order}
                onChange={(e) => onChangeOrder(e.target.value)}
              />
            </div>
          </div>

          {safePreview && (
            <div className="field-group">
              <span className="field-label" style={{ fontSize: '13px' }}>
                ব্যানার প্রিভিউ
              </span>
              <div className="admin-slide-preview">
                <ShimmerImage
                  variant="overlay"
                  src={previewSrc}
                  alt={selectedProduct?.name || 'স্লাইড প্রিভিউ'}
                  className="admin-slide-preview-img"
                  referrerPolicy="no-referrer"
                />
                <div className="admin-slide-preview-overlay">
                  {selectedProduct && (
                    <span className="admin-slide-preview-name">{selectedProduct.name}</span>
                  )}
                  <div className="admin-slide-preview-btns">
                    <span className="admin-slide-preview-btn is-primary">দেখুন</span>
                    <span className="admin-slide-preview-btn">সকল পণ্য</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving
                ? 'সংরক্ষণ হচ্ছে...'
                : editingSlideId
                ? 'স্লাইড আপডেট করুন'
                : 'স্লাইড যোগ করুন'}
            </button>
            {editingSlideId && (
              <button type="button" className="btn btn-outline" onClick={onReset}>
                বাতিল
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="data-section">
        <div className="data-section-header">
          <h2 className="data-section-title tabular">
            বর্তমান স্লাইডার ব্যানারসমূহ ({toBanglaDigits(slides.length)}টি)
          </h2>
        </div>

        {slides.length === 0 ? (
          <div style={{ padding: '32px 20px', textAlign: 'center', color: 'var(--ink-muted)' }}>
            এখনো কোনো স্লাইডার ব্যানার যোগ করা হয়নি। বাম পাশের ফর্ম থেকে ছবি ও পণ্য যোগ করুন।
          </div>
        ) : (
          <div className="admin-slide-list">
            {slides.map((slide, idx) => (
              <div key={slide.id} className="admin-slide-item">
                <div className="admin-slide-item-thumb">
                  <ShimmerImage
                    variant="overlay"
                    src={slide.image_url}
                    alt={slide.product_name || `স্লাইড ${toBanglaDigits(idx + 1)}`}
                    className="admin-slide-preview-img"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="admin-slide-item-info">
                  <div className="admin-slide-item-title">
                    {slide.product_id && slide.product_name ? (
                      <Link
                        href={`/products/${slide.product_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="admin-slide-product-link"
                      >
                        <span>{slide.product_name}</span>
                        <ExternalLink size={12} aria-hidden="true" />
                      </Link>
                    ) : (
                      <span>{slide.product_name || 'পণ্য যুক্ত নেই'}</span>
                    )}
                  </div>
                  <div className="admin-slide-item-meta tabular">
                    ক্রম: {toBanglaDigits(slide.display_order ?? 0)}
                  </div>
                  <div className="admin-slide-item-url">{slide.image_url}</div>
                </div>
                <div className="admin-slide-item-actions">
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => onEdit(slide)}
                    aria-label="সম্পাদনা করুন"
                  >
                    <Edit2 size={13} aria-hidden="true" />
                    <span>সম্পাদনা</span>
                  </button>
                  {confirmDeleteId === slide.id ? (
                    <div style={{ display: 'inline-flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => onDelete(slide.id)}
                      >
                        নিশ্চিত
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onConfirmDelete(null)}
                      >
                        না
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => onConfirmDelete(slide.id)}
                      aria-label="মুছে ফেলুন"
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function ReferralTabView({
  referralData,
  currencySymbol,
  refOrderTaka,
  refCommTaka,
  refRuleSaving,
  onChangeRefOrderTaka,
  onChangeRefCommTaka,
  onSaveRule,
  expandedRefNumber,
  onToggleExpand,
  onOpenPayout,
  confirmDeletePayoutId,
  onConfirmDeletePayout,
  onDeletePayout,
  onExportCsv,
}) {
  const { rule, rows, totals } = referralData;
  const orderVal = Number(refOrderTaka) || 0;
  const commVal = Number(refCommTaka) || 0;
  const ratePct = orderVal > 0 ? Math.round((commVal / orderVal) * 10000) / 100 : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <motion.div
        className="kpi-grid kpi-grid-5"
        variants={STAGGER_CONTAINER}
        initial="hidden"
        animate="show"
      >
        <motion.div variants={STAGGER_ITEM} className="kpi-card">
          <p className="kpi-label">মোট রেফারার</p>
          <p className="kpi-value tabular">{toBanglaDigits(totals.totalReferrers || 0)}</p>
          <p className="kpi-sub">ব্যবহৃত নম্বর</p>
        </motion.div>
        <motion.div variants={STAGGER_ITEM} className="kpi-card">
          <p className="kpi-label">রেফারেল অর্ডার</p>
          <p className="kpi-value tabular">{toBanglaDigits(totals.totalReferralOrders || 0)}টি</p>
          <p className="kpi-sub tabular">
            পেন্ডিং: {toBanglaDigits(totals.totalPendingOrders || 0)}টি · ডেলিভারি সম্পন্ন:{' '}
            {toBanglaDigits(totals.totalDeliveredOrders || 0)}টি
          </p>
        </motion.div>
        <motion.div variants={STAGGER_ITEM} className="kpi-card">
          <p className="kpi-label">বাকি অর্ডার মূল্য</p>
          <p className="kpi-value tabular">
            {formatCurrency(totals.totalRemainingOrderValue || 0, currencySymbol)}
          </p>
          <p className="kpi-sub">ডেলিভারি সম্পন্ন ও হিসাবযোগ্য</p>
        </motion.div>
        <motion.div variants={STAGGER_ITEM} className="kpi-card">
          <p className="kpi-label">মোট প্রাপ্য কমিশন</p>
          <p className="kpi-value tabular" style={{ color: 'var(--accent)' }}>
            {formatCurrency(totals.totalPayableCommission || 0, currencySymbol)}
          </p>
          <p className="kpi-sub">পরিশোধের অপেক্ষায়</p>
        </motion.div>
        <motion.div variants={STAGGER_ITEM} className="kpi-card">
          <p className="kpi-label">পরিশোধিত কমিশন</p>
          <p className="kpi-value tabular">
            {formatCurrency(totals.totalPaidCommission || 0, currencySymbol)}
          </p>
          <p className="kpi-sub">মোট প্রদত্ত টাকা</p>
        </motion.div>
      </motion.div>

      <section className="data-section">
        <div className="data-section-header">
          <div>
            <h2 className="data-section-title">কমিশন নিয়ম সেটিংস</h2>
            <p className="section-meta" style={{ fontSize: '13.5px' }}>
              উদাহরণ: প্রতি ৳১০০ অর্ডারে ৳২০ কমিশন দিলে ৳৫০০ অর্ডারে ৳১০০ কমিশন হবে
            </p>
          </div>
          <span className="status-text status-confirmed tabular">
            বর্তমান হার: {toBanglaDigits(ratePct)}%
          </span>
        </div>
        <form onSubmit={onSaveRule} className="referral-rule-form">
          <div className="field-group">
            <label htmlFor="ref_order_taka" className="field-label">
              প্রতি কত টাকা অর্ডারে ({currencySymbol})
            </label>
            <input
              id="ref_order_taka"
              type="number"
              min="1"
              step="1"
              className="field-input tabular"
              value={refOrderTaka}
              onChange={(e) => onChangeRefOrderTaka(e.target.value)}
              required
            />
          </div>
          <div className="field-group">
            <label htmlFor="ref_comm_taka" className="field-label">
              কমিশনের পরিমাণ ({currencySymbol})
            </label>
            <input
              id="ref_comm_taka"
              type="number"
              min="0"
              step="1"
              className="field-input tabular"
              value={refCommTaka}
              onChange={(e) => onChangeRefCommTaka(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={refRuleSaving}>
            {refRuleSaving ? 'সংরক্ষণ হচ্ছে...' : 'নিয়ম সংরক্ষণ করুন'}
          </button>
        </form>
        <div style={{ padding: '0 20px 16px 20px', fontSize: '13px', color: 'var(--ink-muted)' }}>
          সক্রিয় নিয়ম: প্রতি{' '}
          <strong className="tabular">{formatCurrency(rule.order_amount, currencySymbol)}</strong>{' '}
          পণ্যের অর্ডারে{' '}
          <strong className="tabular">{formatCurrency(rule.commission, currencySymbol)}</strong>{' '}
          কমিশন (শুধুমাত্র ডেলিভারি সম্পন্ন অর্ডারে যোগ হয়; ডেলিভারি চার্জ ও বাতিল অর্ডার বাদে)।
        </div>
      </section>

      <section className="data-section">
        <div className="data-section-header">
          <h2 className="data-section-title tabular">
            রেফারেল নম্বর তালিকা ({toBanglaDigits(rows.length)}টি)
          </h2>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={rows.length === 0}
            onClick={onExportCsv}
          >
            <Download size={14} aria-hidden="true" />
            <span>CSV ডাউনলোড</span>
          </button>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>রেফারেল নম্বর</th>
                <th className="is-right">মোট অর্ডার</th>
                <th className="is-right">পেন্ডিং / সম্পন্ন</th>
                <th className="is-right">বাকি অর্ডার মূল্য</th>
                <th className="is-right">প্রাপ্য কমিশন</th>
                <th className="is-right">পরিশোধিত</th>
                <th className="is-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                    এখনো কোনো অর্ডারে রেফারেল নম্বর ব্যবহার করা হয়নি।
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const isExpanded = expandedRefNumber === row.referral_number;
                  return (
                    <ReferralRowGroup
                      key={row.referral_number}
                      row={row}
                      isExpanded={isExpanded}
                      currencySymbol={currencySymbol}
                      onToggle={() => onToggleExpand(row.referral_number)}
                      onOpenPayout={() => onOpenPayout(row)}
                      confirmDeletePayoutId={confirmDeletePayoutId}
                      onConfirmDeletePayout={onConfirmDeletePayout}
                      onDeletePayout={onDeletePayout}
                    />
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function ReferralRowGroup({
  row,
  isExpanded,
  currencySymbol,
  onToggle,
  onOpenPayout,
  confirmDeletePayoutId,
  onConfirmDeletePayout,
  onDeletePayout,
}) {
  return (
    <>
      <tr>
        <td className="tabular" style={{ fontWeight: 700 }}>
          {String(row.referral_number || '')}
        </td>
        <td className="is-right tabular">{toBanglaDigits(row.order_count)}টি</td>
        <td className="is-right tabular">
          <span>পেন্ডিং: {toBanglaDigits(row.pending_order_count ?? 0)}টি</span>
          <div style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>
            সম্পন্ন: {toBanglaDigits(row.delivered_order_count ?? 0)}টি
          </div>
        </td>
        <td className="is-right tabular">
          {formatCurrency(row.remaining_order_value, currencySymbol)}
        </td>
        <td
          className="is-right tabular"
          style={{
            fontWeight: 700,
            color: row.payable_commission > 0 ? 'var(--accent)' : 'var(--ink-muted)',
          }}
        >
          {formatCurrency(row.payable_commission, currencySymbol)}
        </td>
        <td className="is-right tabular">
          {formatCurrency(row.paid_commission, currencySymbol)}
        </td>
        <td className="is-right">
          <div style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={row.payable_commission <= 0}
              onClick={onOpenPayout}
            >
              <Wallet size={13} aria-hidden="true" />
              <span>কমিশন দিন</span>
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={onToggle}>
              <span>{isExpanded ? 'লুকান' : 'বিস্তারিত'}</span>
              {isExpanded ? (
                <ChevronUp size={14} aria-hidden="true" />
              ) : (
                <ChevronDown size={14} aria-hidden="true" />
              )}
            </button>
          </div>
        </td>
      </tr>
      {isExpanded && (
        <tr>
          <td colSpan={7} style={{ padding: 0 }}>
            <div className="order-expand-panel">
              <div className="order-expand-grid">
                <div>
                  <h4 className="footer-heading" style={{ fontSize: '14px' }}>
                    রেফারকৃত অর্ডারসমূহ ({toBanglaDigits((row.orders || []).length)}টি)
                  </h4>
                  {(row.orders || []).length === 0 ? (
                    <p style={{ margin: 0, fontSize: '13px', color: 'var(--ink-muted)' }}>
                      কোনো সক্রিয় অর্ডার নেই।
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {(row.orders || []).map((ord) => (
                        <div key={ord.id} className="summary-row" style={{ fontSize: '13.5px' }}>
                          <span>
                            <strong className="tabular">{ord.order_number}</strong> · {ord.customer_name} (
                            {ORDER_STATUS_LABELS[ord.status] || ord.status} —{' '}
                            {ord.status === 'delivered' ? 'কমিশন যুক্ত' : 'ডেলিভারির অপেক্ষায়'})
                          </span>
                          <span className="tabular">
                            {formatCurrency(ord.product_value, currencySymbol)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="footer-heading" style={{ fontSize: '14px' }}>
                    কমিশন পরিশোধের ইতিহাস ({toBanglaDigits((row.payouts || []).length)}টি)
                  </h4>
                  {(row.payouts || []).length === 0 ? (
                    <p style={{ margin: 0, fontSize: '13px', color: 'var(--ink-muted)' }}>
                      এখনো কোনো কমিশন পরিশোধ করা হয়নি।
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {(row.payouts || []).map((pay) => (
                        <div key={pay.id} className="payout-history-item">
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '13.5px', fontWeight: 600 }} className="tabular">
                              {formatCurrency(pay.amount, currencySymbol)} · {pay.payment_method}
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--ink-muted)' }} className="tabular">
                              কর্তনকৃত অর্ডার মূল্য:{' '}
                              {formatCurrency(pay.deducted_order_value, currencySymbol)} ·{' '}
                              {formatBanglaDate(pay.created_at)}
                              {pay.note ? ` · ${pay.note}` : ''}
                            </div>
                          </div>
                          {confirmDeletePayoutId === pay.id ? (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => onDeletePayout(pay.id)}
                            >
                              নিশ্চিত বাতিল
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ color: 'var(--danger)' }}
                              onClick={() => onConfirmDeletePayout(pay.id)}
                              aria-label="পেমেন্ট রেকর্ড বাতিল করুন"
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function ReferralPayoutModal({
  row,
  rule,
  currencySymbol,
  amountTaka,
  paymentMethod,
  couponCode,
  note,
  saving,
  onChangeAmount,
  onChangeMethod,
  onChangeCouponCode,
  onChangeNote,
  onClose,
  onSubmit,
}) {
  const isCouponPayout = paymentMethod === 'কুপন কোড';
  const cleanCouponCode = isCouponPayout ? normalizeCouponCode(couponCode) : '';
  const invalidCoupon = isCouponPayout && cleanCouponCode.length < 2;
  const amount = Math.max(0, Math.round((Number(amountTaka) || 0) * 100) / 100);
  const deductedOrder = computePayoutDeduction(
    amount,
    row.remaining_order_value,
    rule.order_amount,
    rule.commission
  );
  const nextRemainingOrder = Math.max(
    0,
    Math.round((row.remaining_order_value - deductedOrder) * 100) / 100
  );
  const nextPayable = Math.max(
    0,
    Math.round((row.payable_commission - amount) * 100) / 100
  );
  const overLimit = amount > row.payable_commission + 0.009;

  return (
    <motion.div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="কমিশন পরিশোধ"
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
        style={{ maxWidth: '520px' }}
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.98 }}
        transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
      >
        <div className="modal-header">
          <div>
            <h2 className="panel-heading" style={{ fontSize: '20px', margin: 0 }}>
              কমিশন পরিশোধ করুন
            </h2>
            <p className="section-meta tabular" style={{ fontSize: '13.5px' }}>
              রেফারেল নম্বর: {toBanglaDigits(row.referral_number)}
            </p>
          </div>
          <button
            type="button"
            className="drawer-close-btn"
            onClick={onClose}
            aria-label="বন্ধ করুন"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="form-grid">
          <div className="pdp-spec-list" style={{ marginTop: 0, paddingTop: '10px' }}>
            <div>
              <span className="pdp-spec-label">বর্তমান বাকি অর্ডার মূল্য</span>
              <span className="pdp-spec-value tabular">
                {formatCurrency(row.remaining_order_value, currencySymbol)}
              </span>
            </div>
            <div>
              <span className="pdp-spec-label">বর্তমান প্রাপ্য কমিশন</span>
              <span className="pdp-spec-value tabular" style={{ color: 'var(--accent)' }}>
                {formatCurrency(row.payable_commission, currencySymbol)}
              </span>
            </div>
          </div>

          <div className="field-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label htmlFor="payout_amount" className="field-label">
                পরিশোধের পরিমাণ ({currencySymbol}) *
              </label>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ minHeight: '28px', padding: '2px 8px', fontSize: '12.5px' }}
                onClick={() => onChangeAmount(String(row.payable_commission))}
              >
                পূর্ণ টাকা বসান
              </button>
            </div>
            <input
              id="payout_amount"
              type="number"
              min="1"
              step="0.01"
              className={`field-input tabular ${overLimit ? 'is-error' : ''}`}
              value={amountTaka}
              onChange={(e) => onChangeAmount(e.target.value)}
              required
            />
            {overLimit && (
              <span className="field-error">প্রাপ্য কমিশনের চেয়ে বেশি টাকা দেওয়া যাবে না।</span>
            )}
          </div>

          <div className="field-group">
            <label htmlFor="payout_method" className="field-label">
              পেমেন্ট মাধ্যম
            </label>
            <select
              id="payout_method"
              className="field-select"
              value={paymentMethod}
              onChange={(e) => onChangeMethod(e.target.value)}
            >
              {PAYOUT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {isCouponPayout && (
            <div className="field-group">
              <label htmlFor="payout_coupon_code" className="field-label">
                কুপন কোড *
              </label>
              <input
                id="payout_coupon_code"
                type="text"
                maxLength={50}
                className="field-input tabular"
                value={couponCode}
                onChange={(e) => onChangeCouponCode(e.target.value.toUpperCase())}
                placeholder="যেমন: REF300"
                autoComplete="off"
                required
              />
              <span className="field-optional" style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>
                একবার ব্যবহারযোগ্য, মেয়াদহীন এবং শুধু {String(row.referral_number || '')} নম্বরের চেকআউটে প্রযোজ্য হবে।
              </span>
            </div>
          )}

          <div className="field-group">
            <label htmlFor="payout_note" className="field-label">
              ট্রানজেকশন আইডি / নোট <span className="field-optional">(ঐচ্ছিক)</span>
            </label>
            <input
              id="payout_note"
              type="text"
              className="field-input"
              value={note}
              onChange={(e) => onChangeNote(e.target.value)}
              placeholder={isCouponPayout ? 'যেমন: রেফারেল কমিশন কুপন' : 'যেমন: বিকাশ ট্রানজেকশন আইডি'}
            />
          </div>

          <div className="cod-note-box" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div className="summary-row" style={{ fontSize: '13.5px' }}>
              <span>কর্তনযোগ্য অর্ডার মূল্য:</span>
              <strong className="tabular">
                {formatCurrency(deductedOrder, currencySymbol)}
              </strong>
            </div>
            <div className="summary-row" style={{ fontSize: '13.5px' }}>
              <span>পরিশোধের পর বাকি অর্ডার মূল্য:</span>
              <strong className="tabular">
                {formatCurrency(nextRemainingOrder, currencySymbol)}
              </strong>
            </div>
            <div className="summary-row" style={{ fontSize: '13.5px' }}>
              <span>পরিশোধের পর বাকি কমিশন:</span>
              <strong className="tabular" style={{ color: 'var(--accent)' }}>
                {formatCurrency(nextPayable, currencySymbol)}
              </strong>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-outline" onClick={onClose}>
              বাতিল
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving || overLimit || amount <= 0 || invalidCoupon}
            >
              {saving ? 'সংরক্ষণ হচ্ছে...' : 'কমিশন পরিশোধ নিশ্চিত করুন'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

function OrderRowGroup({
  order,
  isExpanded,
  isSelected,
  currencySymbol,
  updating,
  onToggleSelect,
  onToggle,
  onStatusChange,
  onSaveCourierNote,
  onPrintInvoice,
}) {
  const [editedNote, setEditedNote] = useState(null);
  const noteDraft = editedNote !== null ? editedNote : order.courier_note || '';

  return (
    <>
      <tr className={isSelected ? 'is-selected-row' : undefined}>
        <td>
          <input
            type="checkbox"
            checked={Boolean(isSelected)}
            aria-label={`অর্ডার ${order.order_number} নির্বাচন করুন`}
            onChange={onToggleSelect}
          />
        </td>
        <td className="tabular" style={{ fontWeight: 700 }}>
          {order.order_number}
        </td>
        <td>{order.customer_name}</td>
        <td className="tabular">{order.customer_phone}</td>
        <td>{formatBanglaDate(order.created_at)}</td>
        <td className="is-right tabular" style={{ fontWeight: 600 }}>
          {formatCurrency(order.total, currencySymbol)}
        </td>
        <td>
          <select
            className="select-input"
            style={{ height: '34px', fontSize: '13px', padding: '0 8px' }}
            value={order.status}
            disabled={updating}
            aria-label={`অর্ডার ${order.order_number} স্ট্যাটাস`}
            onChange={(e) => onStatusChange(e.target.value)}
          >
            {ORDER_STATUSES.map((st) => (
              <option key={st} value={st}>
                {ORDER_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        </td>
        <td className="is-right">
          <button type="button" className="btn btn-outline btn-sm" onClick={onToggle}>
            <span>{isExpanded ? 'লুকান' : 'বিস্তারিত'}</span>
            {isExpanded ? (
              <ChevronUp size={14} aria-hidden="true" />
            ) : (
              <ChevronDown size={14} aria-hidden="true" />
            )}
          </button>
        </td>
      </tr>
      {isExpanded && (
        <tr>
          <td colSpan={8} style={{ padding: 0 }}>
            <motion.div
              className="order-expand-panel"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
            >
              <div className="order-expand-grid">
                <div>
                  <h4 className="footer-heading" style={{ fontSize: '14px' }}>
                    অর্ডারকৃত পণ্যসমূহ
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {(order.items || []).map((li) => (
                      <div key={li.id || li.product_id} className="summary-row">
                        <span>
                          {li.product_name} × {toBanglaDigits(li.quantity)}
                        </span>
                        <span className="tabular">
                          {formatCurrency(li.line_total, currencySymbol)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <h4 className="footer-heading" style={{ fontSize: '14px' }}>
                    ডেলিভারি তথ্য
                  </h4>
                  <p style={{ margin: 0, fontSize: '13.5px' }}>
                    <strong>ঠিকানা:</strong> {order.delivery_address}
                  </p>
                  <p style={{ margin: 0, fontSize: '13.5px' }}>
                    <strong>পেমেন্ট:</strong> ক্যাশ অন ডেলিভারি
                  </p>
                  <p style={{ margin: 0, fontSize: '13.5px' }} className="tabular">
                    <strong>উপমোট:</strong> {formatCurrency(order.subtotal, currencySymbol)}
                  </p>
                  {Number(order.discount_amount || 0) > 0 && (
                    <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--accent)' }} className="tabular">
                      <strong>ছাড় ({order.coupon_code || 'কুপন'}):</strong> -
                      {formatCurrency(order.discount_amount, currencySymbol)}
                    </p>
                  )}
                  <p style={{ margin: 0, fontSize: '13.5px' }} className="tabular">
                    <strong>ডেলিভারি চার্জ:</strong>{' '}
                    {Number(order.delivery_charge || 0) === 0
                      ? 'ফ্রি'
                      : formatCurrency(order.delivery_charge, currencySymbol)}
                  </p>
                  <p style={{ margin: 0, fontSize: '13.5px' }} className="tabular">
                    <strong>সর্বমোট:</strong> {formatCurrency(order.total, currencySymbol)}
                  </p>
                  {order.referral_number && (
                    <p style={{ margin: 0, fontSize: '13.5px' }} className="tabular">
                      <strong>রেফারেল নম্বর:</strong> {toBanglaDigits(order.referral_number)}
                    </p>
                  )}
                  {order.order_notes && (
                    <p style={{ margin: 0, fontSize: '13.5px' }}>
                      <strong>গ্রাহকের নোট:</strong> {order.order_notes}
                    </p>
                  )}
                  <div className="courier-note-editor">
                    <label
                      htmlFor={`courier_note_${order.id}`}
                      className="field-label"
                      style={{ fontSize: '12.5px' }}
                    >
                      কুরিয়ার / ট্র্যাকিং নোট
                    </label>
                    <div className="courier-note-row">
                      <input
                        id={`courier_note_${order.id}`}
                        type="text"
                        className="field-input"
                        style={{ height: '34px', fontSize: '13px' }}
                        value={noteDraft}
                        onChange={(e) => setEditedNote(e.target.value)}
                        placeholder="যেমন: Steadfast CN-123456"
                        maxLength={400}
                      />
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={updating}
                        onClick={async () => {
                          const ok = await onSaveCourierNote(noteDraft);
                          if (ok) setEditedNote(null);
                        }}
                      >
                        সংরক্ষণ
                      </button>
                    </div>
                  </div>
                  <div style={{ marginTop: '8px' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={onPrintInvoice}
                    >
                      <Printer size={14} aria-hidden="true" />
                      <span>চালান প্রিন্ট করুন</span>
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </td>
        </tr>
      )}
    </>
  );
}
