-- পাইকারি বাজার — PostgreSQL স্কিমা (সম্পূর্ণ টাকা / BDT ভিত্তিক)
-- Supabase Session Pooler (পোর্ট 5432) ও PostgreSQL 15+ এর জন্য সম্পূর্ণ প্রস্তুত
-- কোনো কাস্টমার অ্যাকাউন্ট টেবিল নেই — সরাসরি ক্যাশ অন ডেলিভারি অর্ডার সিস্টেম

CREATE TABLE IF NOT EXISTS admin (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  username VARCHAR(80) NOT NULL UNIQUE,
  phone VARCHAR(40) NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  site_name VARCHAR(120) NOT NULL DEFAULT 'পাইকারি বাজার',
  site_title VARCHAR(180) NOT NULL DEFAULT 'পাইকারি বাজার — গৃহস্থালি ও অফিস সামগ্রীর বিশ্বস্ত ঠিকানা',
  site_description TEXT NOT NULL DEFAULT 'সারা দেশে ক্যাশ অন ডেলিভারিতে মানসম্মত লাইটিং, সিরামিক, ওয়ার্কস্পেস ও টেক্সটাইল পণ্য পাইকারি ও খুচরা মূল্যে অর্ডার করুন।',
  header_announcement VARCHAR(200) NOT NULL DEFAULT 'সারা দেশে ফ্রি ডেলিভারি · কোনো অ্যাকাউন্ট ছাড়াই সরাসরি অর্ডার করুন',
  header_cta_label VARCHAR(60) NOT NULL DEFAULT 'ব্যাগ',
  nav_home_label VARCHAR(40) NOT NULL DEFAULT 'হোম',
  nav_checkout_label VARCHAR(40) NOT NULL DEFAULT 'চেকআউট',
  nav_track_label VARCHAR(40) NOT NULL DEFAULT 'আমার অর্ডার',
  nav_referral_label VARCHAR(40) NOT NULL DEFAULT 'আমার রেফার',
  show_announcement BOOLEAN NOT NULL DEFAULT TRUE,
  show_checkout_link BOOLEAN NOT NULL DEFAULT TRUE,
  show_track_link BOOLEAN NOT NULL DEFAULT TRUE,
  show_referral_link BOOLEAN NOT NULL DEFAULT TRUE,
  footer_copyright VARCHAR(200) NOT NULL DEFAULT '© ২০২৬ পাইকারি বাজার। সর্বস্বত্ব সংরক্ষিত।',
  footer_about TEXT NOT NULL DEFAULT 'পাইকারি বাজার থেকে সরাসরি মানসম্মত গৃহস্থালি ও অফিস সামগ্রী সারা দেশে ক্যাশ অন ডেলিভারিতে সংগ্রহ করুন।',
  contact_phone VARCHAR(60) NOT NULL DEFAULT '০১৭০০-০০০০০০',
  contact_address VARCHAR(240) NOT NULL DEFAULT 'চকবাজার ও গুলশান ডিস্ট্রিবিউশন সেন্টার, ঢাকা',
  delivery_note VARCHAR(240) NOT NULL DEFAULT 'ঢাকার ভিতরে ২৪–৪৮ ঘণ্টা ও ঢাকার বাইরে ৩–৫ কার্যদিবসে ডেলিভারি।',
  currency_symbol VARCHAR(12) NOT NULL DEFAULT '৳',
  delivery_charge NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (delivery_charge >= 0),
  whatsapp_number VARCHAR(40) NOT NULL DEFAULT '',
  logo_url TEXT NOT NULL DEFAULT '',
  favicon_url TEXT NOT NULL DEFAULT '',
  social_preview_url TEXT NOT NULL DEFAULT '',
  privacy_policy TEXT NOT NULL DEFAULT '',
  flash_sale_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  flash_sale_badge VARCHAR(40) NOT NULL DEFAULT 'ফ্ল্যাশ সেল',
  flash_sale_title VARCHAR(140) NOT NULL DEFAULT '',
  flash_sale_subtitle VARCHAR(220) NOT NULL DEFAULT '',
  flash_sale_cta_label VARCHAR(40) NOT NULL DEFAULT 'অফার দেখুন',
  flash_sale_cta_url VARCHAR(300) NOT NULL DEFAULT '#catalog',
  flash_sale_ends_at TEXT NOT NULL DEFAULT '',
  marquee_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  marquee_text VARCHAR(300) NOT NULL DEFAULT '',
  marquee_url VARCHAR(300) NOT NULL DEFAULT '/offers-guide',
  offers_guide_title VARCHAR(160) NOT NULL DEFAULT 'রেফার ও কুপন সিস্টেম গাইড',
  offers_guide_subtitle VARCHAR(260) NOT NULL DEFAULT '',
  offers_guide_referral_title VARCHAR(140) NOT NULL DEFAULT 'রেফারেল কমিশন সিস্টেম',
  offers_guide_referral_body TEXT NOT NULL DEFAULT '',
  offers_guide_coupon_title VARCHAR(140) NOT NULL DEFAULT 'কুপন ডিসকাউন্ট সিস্টেম',
  offers_guide_coupon_body TEXT NOT NULL DEFAULT '',
  offers_guide_note VARCHAR(400) NOT NULL DEFAULT '',
  referral_order_amount NUMERIC(12, 2) NOT NULL DEFAULT 100 CHECK (referral_order_amount > 0),
  referral_commission NUMERIC(12, 2) NOT NULL DEFAULT 20 CHECK (referral_commission >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  slug VARCHAR(120) NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  logo_icon VARCHAR(60) NOT NULL DEFAULT 'Package',
  logo_url TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subcategories (
  id SERIAL PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(120) NOT NULL,
  logo_icon VARCHAR(60) NOT NULL DEFAULT 'Tag',
  logo_url TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (category_id, slug)
);

CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  subcategory_id INTEGER REFERENCES subcategories(id) ON DELETE SET NULL,
  name VARCHAR(160) NOT NULL,
  english_name VARCHAR(200) NOT NULL DEFAULT '',
  slug VARCHAR(180) NOT NULL UNIQUE,
  sku VARCHAR(60) NOT NULL UNIQUE,
  short_description TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  compare_at_price NUMERIC(12, 2) DEFAULT NULL CHECK (compare_at_price IS NULL OR compare_at_price >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  image_url TEXT NOT NULL DEFAULT '',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  order_number VARCHAR(40) NOT NULL UNIQUE,
  customer_name VARCHAR(140) NOT NULL,
  customer_phone VARCHAR(40) NOT NULL,
  delivery_address TEXT NOT NULL,
  order_notes TEXT NOT NULL DEFAULT '',
  referral_number VARCHAR(40) NOT NULL DEFAULT '',
  payment_method VARCHAR(40) NOT NULL DEFAULT 'cash_on_delivery',
  status VARCHAR(30) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  delivery_zone VARCHAR(30) NOT NULL DEFAULT 'inside_dhaka',
  delivery_charge NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (delivery_charge >= 0),
  coupon_code VARCHAR(50) NOT NULL DEFAULT '',
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  courier_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  product_name VARCHAR(160) NOT NULL,
  unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (line_total >= 0)
);

CREATE TABLE IF NOT EXISTS referral_payouts (
  id SERIAL PRIMARY KEY,
  referral_number VARCHAR(40) NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  deducted_order_value NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (deducted_order_value >= 0),
  payment_method VARCHAR(60) NOT NULL DEFAULT 'বিকাশ',
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hero_slides (
  id SERIAL PRIMARY KEY,
  image_url TEXT NOT NULL,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_reviews (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  reviewer_name VARCHAR(100) NOT NULL,
  rating SMALLINT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS coupons (
  id SERIAL PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  discount_type VARCHAR(20) NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  discount_value NUMERIC(12, 2) NOT NULL CHECK (discount_value > 0),
  min_order_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (min_order_amount >= 0),
  max_uses INTEGER DEFAULT NULL CHECK (max_uses IS NULL OR max_uses > 0),
  max_uses_per_phone INTEGER DEFAULT NULL CHECK (max_uses_per_phone IS NULL OR max_uses_per_phone > 0),
  target_scope VARCHAR(20) NOT NULL DEFAULT 'all' CHECK (target_scope IN ('all', 'specific')),
  allowed_phones JSONB NOT NULL DEFAULT '[]'::jsonb,
  used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  expires_at TIMESTAMPTZ DEFAULT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS social_links (
  id SERIAL PRIMARY KEY,
  platform VARCHAR(40) NOT NULL,
  label VARCHAR(80) NOT NULL,
  url TEXT NOT NULL,
  icon_url TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS github_images_config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  github_image_token TEXT NOT NULL DEFAULT '',
  github_image_repo VARCHAR(160) NOT NULL DEFAULT '',
  github_image_branch VARCHAR(80) NOT NULL DEFAULT 'main',
  webp_quality INTEGER NOT NULL DEFAULT 92 CHECK (webp_quality >= 75 AND webp_quality <= 100),
  max_image_width INTEGER NOT NULL DEFAULT 1600 CHECK (max_image_width >= 600 AND max_image_width <= 4000),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key VARCHAR(180) PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 1 CHECK (count >= 0),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_subcategories_category ON subcategories(category_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_subcategory ON products(subcategory_id);
CREATE INDEX IF NOT EXISTS idx_products_active ON products(is_active);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_referral_number ON orders(referral_number);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_referral_payouts_number ON referral_payouts(referral_number);
CREATE INDEX IF NOT EXISTS idx_hero_slides_order ON hero_slides(display_order, id);
CREATE INDEX IF NOT EXISTS idx_product_reviews_product ON product_reviews(product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_coupons_code ON coupons(code);
CREATE INDEX IF NOT EXISTS idx_social_links_order ON social_links(sort_order ASC, id ASC);
CREATE INDEX IF NOT EXISTS idx_rate_limits_expires ON rate_limits(expires_at);

INSERT INTO categories (name, slug, description, logo_icon, logo_url, display_order)
VALUES (
  'সকল ক্যাটাগরি',
  'all-categories',
  'সব ক্যাটাগরি ও সাব-ক্যাটাগরির সকল পণ্য এক জায়গায় দেখুন।',
  'Grid',
  '',
  -1
)
ON CONFLICT DO NOTHING;
