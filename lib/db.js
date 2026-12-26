import { Pool } from 'pg';
import {
  DEFAULT_SETTINGS,
  DEFAULT_PRIVACY_POLICY,
  SEED_CATEGORIES,
  SEED_SUBCATEGORIES,
  SEED_PRODUCTS,
  SEED_ORDERS,
  SEED_HERO_SLIDES,
} from './seedData';
import { formatWhatsAppUrl, roundMoney } from './commerce';

const globalDb = globalThis;

function createPool(connectionString) {
  const isLocal =
    connectionString.includes('localhost') || connectionString.includes('127.0.0.1');
  return new Pool({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 5,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 20000,
  });
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS admin (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    username VARCHAR(80) NOT NULL UNIQUE,
    phone VARCHAR(40) NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `ALTER TABLE admin ADD COLUMN IF NOT EXISTS phone VARCHAR(40) NOT NULL DEFAULT ''`,
  `CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    site_name VARCHAR(120) NOT NULL,
    site_title VARCHAR(180) NOT NULL,
    site_description TEXT NOT NULL DEFAULT '',
    header_announcement VARCHAR(200) NOT NULL DEFAULT '',
    header_cta_label VARCHAR(60) NOT NULL DEFAULT 'ব্যাগ',
    nav_home_label VARCHAR(40) NOT NULL DEFAULT 'হোম',
    nav_checkout_label VARCHAR(40) NOT NULL DEFAULT 'চেকআউট',
    nav_track_label VARCHAR(40) NOT NULL DEFAULT 'আমার অর্ডার',
    nav_referral_label VARCHAR(40) NOT NULL DEFAULT 'আমার রেফার',
    show_announcement BOOLEAN NOT NULL DEFAULT TRUE,
    show_checkout_link BOOLEAN NOT NULL DEFAULT TRUE,
    show_track_link BOOLEAN NOT NULL DEFAULT TRUE,
    show_referral_link BOOLEAN NOT NULL DEFAULT TRUE,
    footer_copyright VARCHAR(200) NOT NULL DEFAULT '',
    footer_about TEXT NOT NULL DEFAULT '',
    contact_phone VARCHAR(60) NOT NULL DEFAULT '',
    contact_address VARCHAR(240) NOT NULL DEFAULT '',
    delivery_note VARCHAR(240) NOT NULL DEFAULT '',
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
    referral_order_amount NUMERIC(12, 2) NOT NULL DEFAULT 100 CHECK (referral_order_amount > 0),
    referral_commission NUMERIC(12, 2) NOT NULL DEFAULT 20 CHECK (referral_commission >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `ALTER TABLE settings ADD COLUMN IF NOT EXISTS whatsapp_number VARCHAR(40) NOT NULL DEFAULT ''`,
  `ALTER TABLE settings ADD COLUMN IF NOT EXISTS logo_url TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE settings ADD COLUMN IF NOT EXISTS favicon_url TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE settings ADD COLUMN IF NOT EXISTS social_preview_url TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE settings ADD COLUMN IF NOT EXISTS privacy_policy TEXT NOT NULL DEFAULT ''`,
  `CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    slug VARCHAR(120) NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    logo_icon VARCHAR(60) NOT NULL DEFAULT 'Package',
    logo_url TEXT NOT NULL DEFAULT '',
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `ALTER TABLE categories ADD COLUMN IF NOT EXISTS logo_icon VARCHAR(60) NOT NULL DEFAULT 'Package'`,
  `ALTER TABLE categories ADD COLUMN IF NOT EXISTS logo_url TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE categories ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0`,
  `CREATE TABLE IF NOT EXISTS subcategories (
    id SERIAL PRIMARY KEY,
    category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(120) NOT NULL,
    logo_icon VARCHAR(60) NOT NULL DEFAULT 'Tag',
    logo_url TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (category_id, slug)
  )`,
  `ALTER TABLE subcategories ADD COLUMN IF NOT EXISTS logo_icon VARCHAR(60) NOT NULL DEFAULT 'Tag'`,
  `ALTER TABLE subcategories ADD COLUMN IF NOT EXISTS logo_url TEXT NOT NULL DEFAULT ''`,
  `CREATE TABLE IF NOT EXISTS products (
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
    stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    image_url TEXT NOT NULL DEFAULT '',
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS english_name VARCHAR(200) NOT NULL DEFAULT ''`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS short_description TEXT NOT NULL DEFAULT ''`,
  `UPDATE products SET short_description = description WHERE (short_description IS NULL OR BTRIM(short_description) = '') AND BTRIM(COALESCE(description, '')) <> ''`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS compare_at_price NUMERIC(12, 2) DEFAULT NULL`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`,
  `CREATE TABLE IF NOT EXISTS orders (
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
  )`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS order_notes TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS referral_number VARCHAR(40) NOT NULL DEFAULT ''`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_zone VARCHAR(30) NOT NULL DEFAULT 'inside_dhaka'`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS coupon_code VARCHAR(50) NOT NULL DEFAULT ''`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS courier_note TEXT NOT NULL DEFAULT ''`,
  `CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
    product_name VARCHAR(160) NOT NULL,
    unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    line_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (line_total >= 0)
  )`,
  `CREATE TABLE IF NOT EXISTS referral_payouts (
    id SERIAL PRIMARY KEY,
    referral_number VARCHAR(40) NOT NULL,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    deducted_order_value NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (deducted_order_value >= 0),
    payment_method VARCHAR(60) NOT NULL DEFAULT 'বিকাশ',
    note TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS hero_slides (
    id SERIAL PRIMARY KEY,
    image_url TEXT NOT NULL,
    product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS product_reviews (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    reviewer_name VARCHAR(100) NOT NULL,
    rating SMALLINT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS coupons (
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
  )`,
  `CREATE TABLE IF NOT EXISTS social_links (
    id SERIAL PRIMARY KEY,
    platform VARCHAR(40) NOT NULL,
    label VARCHAR(80) NOT NULL,
    url TEXT NOT NULL,
    icon_url TEXT NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS github_images_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    github_image_token TEXT NOT NULL DEFAULT '',
    github_image_repo VARCHAR(160) NOT NULL DEFAULT '',
    github_image_branch VARCHAR(80) NOT NULL DEFAULT 'main',
    webp_quality INTEGER NOT NULL DEFAULT 92 CHECK (webp_quality >= 75 AND webp_quality <= 100),
    max_image_width INTEGER NOT NULL DEFAULT 1600 CHECK (max_image_width >= 600 AND max_image_width <= 4000),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
    bucket_key VARCHAR(180) PRIMARY KEY,
    count INTEGER NOT NULL DEFAULT 1 CHECK (count >= 0),
    expires_at TIMESTAMPTZ NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_subcategories_category ON subcategories(category_id)`,
  `CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id)`,
  `CREATE INDEX IF NOT EXISTS idx_products_subcategory ON products(subcategory_id)`,
  `CREATE INDEX IF NOT EXISTS idx_products_active ON products(is_active)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_referral_number ON orders(referral_number)`,
  `CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id)`,
  `CREATE INDEX IF NOT EXISTS idx_referral_payouts_number ON referral_payouts(referral_number)`,
  `CREATE INDEX IF NOT EXISTS idx_hero_slides_order ON hero_slides(display_order, id)`,
  `CREATE INDEX IF NOT EXISTS idx_product_reviews_product ON product_reviews(product_id, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_coupons_code ON coupons(code)`,
  `CREATE INDEX IF NOT EXISTS idx_social_links_order ON social_links(sort_order ASC, id ASC)`,
  `CREATE INDEX IF NOT EXISTS idx_rate_limits_expires ON rate_limits(expires_at)`,
];

/**
 * Lossless, idempotent migration from legacy paisa (*_cents), stock_quantity, and unused compare_price
 * columns into clean BDT Taka NUMERIC(12,2) columns and a single products.stock column.
 * Safe to run repeatedly on both legacy and freshly created databases.
 */
const BDT_SCHEMA_MIGRATION_SQL = `
DO $$
DECLARE
  v_type TEXT;
BEGIN
  -- 1. Ensure all clean BDT target columns exist
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS delivery_charge NUMERIC(12, 2) NOT NULL DEFAULT 0;
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS referral_order_amount NUMERIC(12, 2) NOT NULL DEFAULT 100;
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS referral_commission NUMERIC(12, 2) NOT NULL DEFAULT 20;

  ALTER TABLE products ADD COLUMN IF NOT EXISTS price NUMERIC(12, 2) NOT NULL DEFAULT 0;
  ALTER TABLE products ADD COLUMN IF NOT EXISTS stock INTEGER NOT NULL DEFAULT 0;

  ALTER TABLE orders ADD COLUMN IF NOT EXISTS subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0;
  ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_charge NUMERIC(12, 2) NOT NULL DEFAULT 0;
  ALTER TABLE orders ADD COLUMN IF NOT EXISTS total NUMERIC(12, 2) NOT NULL DEFAULT 0;

  ALTER TABLE order_items ADD COLUMN IF NOT EXISTS unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0;
  ALTER TABLE order_items ADD COLUMN IF NOT EXISTS line_total NUMERIC(12, 2) NOT NULL DEFAULT 0;

  ALTER TABLE referral_payouts ADD COLUMN IF NOT EXISTS amount NUMERIC(12, 2) NOT NULL DEFAULT 0;
  ALTER TABLE referral_payouts ADD COLUMN IF NOT EXISTS deducted_order_value NUMERIC(12, 2) NOT NULL DEFAULT 0;

  -- 2. Upgrade any legacy integer money columns to NUMERIC(12, 2) safely
  SELECT data_type INTO v_type FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'settings' AND column_name = 'delivery_charge';
  IF v_type IS DISTINCT FROM 'numeric' THEN
    ALTER TABLE settings ALTER COLUMN delivery_charge TYPE NUMERIC(12, 2) USING COALESCE(delivery_charge, 0)::numeric(12, 2);
  END IF;

  SELECT data_type INTO v_type FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'settings' AND column_name = 'referral_order_amount';
  IF v_type IS DISTINCT FROM 'numeric' THEN
    ALTER TABLE settings ALTER COLUMN referral_order_amount TYPE NUMERIC(12, 2) USING GREATEST(1, COALESCE(referral_order_amount, 100))::numeric(12, 2);
  END IF;

  SELECT data_type INTO v_type FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'settings' AND column_name = 'referral_commission';
  IF v_type IS DISTINCT FROM 'numeric' THEN
    ALTER TABLE settings ALTER COLUMN referral_commission TYPE NUMERIC(12, 2) USING COALESCE(referral_commission, 20)::numeric(12, 2);
  END IF;

  SELECT data_type INTO v_type FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'products' AND column_name = 'price';
  IF v_type IS DISTINCT FROM 'numeric' THEN
    ALTER TABLE products ALTER COLUMN price TYPE NUMERIC(12, 2) USING COALESCE(price, 0)::numeric(12, 2);
  END IF;

  SELECT data_type INTO v_type FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'subtotal';
  IF v_type IS DISTINCT FROM 'numeric' THEN
    ALTER TABLE orders ALTER COLUMN subtotal TYPE NUMERIC(12, 2) USING COALESCE(subtotal, 0)::numeric(12, 2);
  END IF;

  SELECT data_type INTO v_type FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'delivery_charge';
  IF v_type IS DISTINCT FROM 'numeric' THEN
    ALTER TABLE orders ALTER COLUMN delivery_charge TYPE NUMERIC(12, 2) USING COALESCE(delivery_charge, 0)::numeric(12, 2);
  END IF;

  SELECT data_type INTO v_type FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'total';
  IF v_type IS DISTINCT FROM 'numeric' THEN
    ALTER TABLE orders ALTER COLUMN total TYPE NUMERIC(12, 2) USING COALESCE(total, 0)::numeric(12, 2);
  END IF;

  SELECT data_type INTO v_type FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'order_items' AND column_name = 'unit_price';
  IF v_type IS DISTINCT FROM 'numeric' THEN
    ALTER TABLE order_items ALTER COLUMN unit_price TYPE NUMERIC(12, 2) USING COALESCE(unit_price, 0)::numeric(12, 2);
  END IF;

  SELECT data_type INTO v_type FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'order_items' AND column_name = 'line_total';
  IF v_type IS DISTINCT FROM 'numeric' THEN
    ALTER TABLE order_items ALTER COLUMN line_total TYPE NUMERIC(12, 2) USING COALESCE(line_total, 0)::numeric(12, 2);
  END IF;

  SELECT data_type INTO v_type FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'referral_payouts' AND column_name = 'amount';
  IF v_type IS DISTINCT FROM 'numeric' THEN
    ALTER TABLE referral_payouts ALTER COLUMN amount TYPE NUMERIC(12, 2) USING COALESCE(amount, 0)::numeric(12, 2);
  END IF;

  SELECT data_type INTO v_type FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'referral_payouts' AND column_name = 'deducted_order_value';
  IF v_type IS DISTINCT FROM 'numeric' THEN
    ALTER TABLE referral_payouts ALTER COLUMN deducted_order_value TYPE NUMERIC(12, 2) USING COALESCE(deducted_order_value, 0)::numeric(12, 2);
  END IF;

  -- 3. Copy authoritative data from legacy *_cents / stock_quantity columns into clean Taka columns
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'settings' AND column_name = 'delivery_charge_cents'
  ) THEN
    EXECUTE 'UPDATE settings SET delivery_charge = ROUND(GREATEST(0, COALESCE(delivery_charge_cents, 0))::numeric / 100, 2)';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'settings' AND column_name = 'referral_order_amount_cents'
  ) THEN
    EXECUTE 'UPDATE settings SET referral_order_amount = GREATEST(1, ROUND(COALESCE(referral_order_amount_cents, 10000)::numeric / 100, 2))';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'settings' AND column_name = 'referral_commission_cents'
  ) THEN
    EXECUTE 'UPDATE settings SET referral_commission = ROUND(GREATEST(0, COALESCE(referral_commission_cents, 2000))::numeric / 100, 2)';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'products' AND column_name = 'price_cents'
  ) THEN
    EXECUTE 'UPDATE products SET price = ROUND(COALESCE(price_cents, 0)::numeric / 100, 2) WHERE COALESCE(price_cents, 0) > 0';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'products' AND column_name = 'stock_quantity'
  ) THEN
    EXECUTE 'UPDATE products SET stock = GREATEST(0, COALESCE(stock_quantity, 0)) WHERE stock_quantity IS NOT NULL';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'order_items' AND column_name = 'unit_price_cents'
  ) THEN
    EXECUTE 'UPDATE order_items SET unit_price = ROUND(COALESCE(unit_price_cents, 0)::numeric / 100, 2) WHERE COALESCE(unit_price_cents, 0) > 0';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'order_items' AND column_name = 'line_total_cents'
  ) THEN
    EXECUTE 'UPDATE order_items SET line_total = ROUND(COALESCE(line_total_cents, 0)::numeric / 100, 2) WHERE COALESCE(line_total_cents, 0) > 0';
  END IF;

  -- Backfill order_items.line_total if zero while unit_price is positive
  UPDATE order_items
    SET line_total = ROUND(unit_price * quantity, 2)
    WHERE COALESCE(line_total, 0) = 0 AND COALESCE(unit_price, 0) > 0;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'delivery_charge_cents'
  ) THEN
    EXECUTE 'UPDATE orders SET delivery_charge = ROUND(GREATEST(0, COALESCE(delivery_charge_cents, 0))::numeric / 100, 2) WHERE delivery_charge_cents IS NOT NULL';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'total_cents'
  ) THEN
    EXECUTE 'UPDATE orders SET total = ROUND(COALESCE(total_cents, 0)::numeric / 100, 2) WHERE COALESCE(total_cents, 0) > 0';
  END IF;

  -- Recompute authoritative orders.subtotal from order_items for every order that has items
  UPDATE orders o
    SET subtotal = sub.items_total
    FROM (
      SELECT order_id, ROUND(SUM(COALESCE(line_total, 0)), 2) AS items_total
      FROM order_items
      GROUP BY order_id
    ) sub
    WHERE o.id = sub.order_id;

  -- Fallback orders.subtotal for any order without item rows
  UPDATE orders
    SET subtotal = GREATEST(0, ROUND(COALESCE(total, 0) - COALESCE(delivery_charge, 0), 2))
    WHERE COALESCE(subtotal, 0) = 0 AND COALESCE(total, 0) > 0;

  -- Ensure orders.total matches subtotal + delivery_charge when total was 0
  UPDATE orders
    SET total = ROUND(COALESCE(subtotal, 0) + COALESCE(delivery_charge, 0), 2)
    WHERE COALESCE(total, 0) = 0 AND (COALESCE(subtotal, 0) + COALESCE(delivery_charge, 0)) > 0;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'referral_payouts' AND column_name = 'amount_cents'
  ) THEN
    EXECUTE 'UPDATE referral_payouts SET amount = ROUND(COALESCE(amount_cents, 0)::numeric / 100, 2) WHERE COALESCE(amount_cents, 0) > 0';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'referral_payouts' AND column_name = 'deducted_order_value_cents'
  ) THEN
    EXECUTE 'UPDATE referral_payouts SET deducted_order_value = ROUND(GREATEST(0, COALESCE(deducted_order_value_cents, 0))::numeric / 100, 2) WHERE deducted_order_value_cents IS NOT NULL';
  END IF;

  -- 4. Normalize NULLs and enforce NOT NULL + clean defaults
  UPDATE settings SET delivery_charge = 0 WHERE delivery_charge IS NULL;
  UPDATE settings SET referral_order_amount = 100 WHERE referral_order_amount IS NULL OR referral_order_amount <= 0;
  UPDATE settings SET referral_commission = 20 WHERE referral_commission IS NULL;
  ALTER TABLE settings ALTER COLUMN delivery_charge SET DEFAULT 0, ALTER COLUMN delivery_charge SET NOT NULL;
  ALTER TABLE settings ALTER COLUMN referral_order_amount SET DEFAULT 100, ALTER COLUMN referral_order_amount SET NOT NULL;
  ALTER TABLE settings ALTER COLUMN referral_commission SET DEFAULT 20, ALTER COLUMN referral_commission SET NOT NULL;

  UPDATE products SET price = 0 WHERE price IS NULL;
  UPDATE products SET stock = 0 WHERE stock IS NULL;
  ALTER TABLE products ALTER COLUMN price SET DEFAULT 0, ALTER COLUMN price SET NOT NULL;
  ALTER TABLE products ALTER COLUMN stock SET DEFAULT 0, ALTER COLUMN stock SET NOT NULL;

  UPDATE orders SET subtotal = 0 WHERE subtotal IS NULL;
  UPDATE orders SET delivery_charge = 0 WHERE delivery_charge IS NULL;
  UPDATE orders SET total = 0 WHERE total IS NULL;
  ALTER TABLE orders ALTER COLUMN subtotal SET DEFAULT 0, ALTER COLUMN subtotal SET NOT NULL;
  ALTER TABLE orders ALTER COLUMN delivery_charge SET DEFAULT 0, ALTER COLUMN delivery_charge SET NOT NULL;
  ALTER TABLE orders ALTER COLUMN total SET DEFAULT 0, ALTER COLUMN total SET NOT NULL;

  UPDATE order_items SET unit_price = 0 WHERE unit_price IS NULL;
  UPDATE order_items SET line_total = 0 WHERE line_total IS NULL;
  ALTER TABLE order_items ALTER COLUMN unit_price SET DEFAULT 0, ALTER COLUMN unit_price SET NOT NULL;
  ALTER TABLE order_items ALTER COLUMN line_total SET DEFAULT 0, ALTER COLUMN line_total SET NOT NULL;

  UPDATE referral_payouts SET amount = 0 WHERE amount IS NULL;
  UPDATE referral_payouts SET deducted_order_value = 0 WHERE deducted_order_value IS NULL;
  ALTER TABLE referral_payouts ALTER COLUMN amount SET NOT NULL;
  ALTER TABLE referral_payouts ALTER COLUMN deducted_order_value SET DEFAULT 0, ALTER COLUMN deducted_order_value SET NOT NULL;

  -- 5. Drop all obsolete *_cents, duplicate stock_quantity, and unused compare_price columns
  ALTER TABLE settings DROP COLUMN IF EXISTS delivery_charge_cents CASCADE;
  ALTER TABLE settings DROP COLUMN IF EXISTS referral_order_amount_cents CASCADE;
  ALTER TABLE settings DROP COLUMN IF EXISTS referral_commission_cents CASCADE;

  ALTER TABLE products DROP COLUMN IF EXISTS price_cents CASCADE;
  ALTER TABLE products DROP COLUMN IF EXISTS stock_quantity CASCADE;
  ALTER TABLE products DROP COLUMN IF EXISTS compare_price CASCADE;

  ALTER TABLE orders DROP COLUMN IF EXISTS delivery_charge_cents CASCADE;
  ALTER TABLE orders DROP COLUMN IF EXISTS total_cents CASCADE;

  ALTER TABLE order_items DROP COLUMN IF EXISTS unit_price_cents CASCADE;
  ALTER TABLE order_items DROP COLUMN IF EXISTS line_total_cents CASCADE;

  ALTER TABLE referral_payouts DROP COLUMN IF EXISTS amount_cents CASCADE;
  ALTER TABLE referral_payouts DROP COLUMN IF EXISTS deducted_order_value_cents CASCADE;
END $$;
`;

const HERO_SLIDER_MIGRATION_SQL = `
DO $$
DECLARE
  v_fallback_product_id INTEGER;
BEGIN
  -- Add product_id foreign key column to hero_slides if missing
  ALTER TABLE hero_slides ADD COLUMN IF NOT EXISTS product_id INTEGER REFERENCES products(id) ON DELETE SET NULL;

  -- Pick first active product as fallback if image URL matching doesn't find one
  SELECT id INTO v_fallback_product_id
    FROM products
    WHERE is_active = TRUE
    ORDER BY id ASC
    LIMIT 1;

  IF v_fallback_product_id IS NULL THEN
    SELECT id INTO v_fallback_product_id
      FROM products
      ORDER BY id ASC
      LIMIT 1;
  END IF;

  -- Backfill existing slides with real products matching known imagery or SKU
  UPDATE hero_slides hs
    SET product_id = p.id
    FROM products p
    WHERE hs.product_id IS NULL
      AND (
        (hs.image_url = '/images/hero-interior.jpg' AND p.sku = 'PB-LGT-01') OR
        (hs.image_url = '/images/travertine-lamp.jpg' AND p.sku = 'PB-LGT-01') OR
        (hs.image_url = '/images/ceramic-vessel.jpg' AND p.sku = 'PB-CER-02') OR
        (hs.image_url = '/images/desk-tray.jpg' AND p.sku = 'PB-WRK-03') OR
        (hs.image_url = '/images/wall-sconce.jpg' AND p.sku = 'PB-LGT-04') OR
        (hs.image_url = '/images/linen-throw.jpg' AND p.sku = 'PB-TXT-05') OR
        (hs.image_url <> '' AND hs.image_url = p.image_url)
      );

  IF v_fallback_product_id IS NOT NULL THEN
    UPDATE hero_slides
      SET product_id = v_fallback_product_id
      WHERE product_id IS NULL;
  END IF;

  -- Drop obsolete caption column from hero_slides and hero text columns from settings
  ALTER TABLE hero_slides DROP COLUMN IF EXISTS caption;
  ALTER TABLE settings DROP COLUMN IF EXISTS hero_kicker;
  ALTER TABLE settings DROP COLUMN IF EXISTS hero_heading;
  ALTER TABLE settings DROP COLUMN IF EXISTS hero_subheading;
END $$;
`;

const HEADER_NAV_MIGRATION_SQL = `
DO $$
BEGIN
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS nav_track_label VARCHAR(40) NOT NULL DEFAULT 'আমার অর্ডার';
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS nav_referral_label VARCHAR(40) NOT NULL DEFAULT 'আমার রেফার';
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS show_track_link BOOLEAN NOT NULL DEFAULT TRUE;
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS show_referral_link BOOLEAN NOT NULL DEFAULT TRUE;

  ALTER TABLE settings DROP COLUMN IF EXISTS nav_categories_label;
  ALTER TABLE settings DROP COLUMN IF EXISTS nav_admin_label;
  ALTER TABLE settings DROP COLUMN IF EXISTS show_categories_link;
  ALTER TABLE settings DROP COLUMN IF EXISTS show_admin_link;
END $$;
`;

const COUPON_SCOPING_MIGRATION_SQL = `
DO $$
BEGIN
  ALTER TABLE coupons ADD COLUMN IF NOT EXISTS target_scope VARCHAR(20) NOT NULL DEFAULT 'all';
  ALTER TABLE coupons ADD COLUMN IF NOT EXISTS allowed_phones JSONB NOT NULL DEFAULT '[]'::jsonb;
  ALTER TABLE coupons ADD COLUMN IF NOT EXISTS max_uses_per_phone INTEGER DEFAULT NULL;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'coupons_target_scope_check'
  ) THEN
    ALTER TABLE coupons
      ADD CONSTRAINT coupons_target_scope_check CHECK (target_scope IN ('all', 'specific'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'coupons_max_uses_per_phone_check'
  ) THEN
    ALTER TABLE coupons
      ADD CONSTRAINT coupons_max_uses_per_phone_check CHECK (max_uses_per_phone IS NULL OR max_uses_per_phone > 0);
  END IF;
END $$;
`;

const SOCIAL_LINKS_ICON_MIGRATION_SQL = `
DO $$
BEGIN
  ALTER TABLE social_links ADD COLUMN IF NOT EXISTS icon_url TEXT NOT NULL DEFAULT '';
END $$;
`;

const FLASH_SALE_MIGRATION_SQL = `
DO $$
BEGIN
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS flash_sale_enabled BOOLEAN NOT NULL DEFAULT TRUE;
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS flash_sale_badge VARCHAR(40) NOT NULL DEFAULT 'ফ্ল্যাশ সেল';
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS flash_sale_title VARCHAR(140) NOT NULL DEFAULT '';
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS flash_sale_subtitle VARCHAR(220) NOT NULL DEFAULT '';
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS flash_sale_cta_label VARCHAR(40) NOT NULL DEFAULT 'অফার দেখুন';
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS flash_sale_cta_url VARCHAR(300) NOT NULL DEFAULT '#catalog';
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS flash_sale_ends_at TEXT NOT NULL DEFAULT '';

  UPDATE settings
    SET flash_sale_enabled = TRUE,
        flash_sale_badge = 'ফ্ল্যাশ সেল',
        flash_sale_title = 'কোরিয়ান বিউটি কালেকশনে বিশেষ ছাড়!',
        flash_sale_subtitle = 'সীমিত সময়ের অফার শেষ হওয়ার আগেই পছন্দের পণ্য অর্ডার করুন।',
        flash_sale_cta_label = 'অফার দেখুন',
        flash_sale_cta_url = '#catalog',
        flash_sale_ends_at = CASE
          WHEN BTRIM(COALESCE(flash_sale_ends_at, '')) = '' THEN to_char((NOW() + INTERVAL '48 hours') AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
          ELSE flash_sale_ends_at
        END
    WHERE id = 1
      AND BTRIM(COALESCE(flash_sale_title, '')) = '';
END $$;
`;

const MARQUEE_AND_OFFERS_GUIDE_MIGRATION_SQL = `
DO $$
BEGIN
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS marquee_enabled BOOLEAN NOT NULL DEFAULT TRUE;
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS marquee_text VARCHAR(300) NOT NULL DEFAULT '';
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS marquee_url VARCHAR(300) NOT NULL DEFAULT '/offers-guide';
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS offers_guide_title VARCHAR(160) NOT NULL DEFAULT 'রেফার ও কুপন সিস্টেম গাইড';
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS offers_guide_subtitle VARCHAR(260) NOT NULL DEFAULT '';
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS offers_guide_referral_title VARCHAR(140) NOT NULL DEFAULT 'রেফারেল কমিশন সিস্টেম';
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS offers_guide_referral_body TEXT NOT NULL DEFAULT '';
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS offers_guide_coupon_title VARCHAR(140) NOT NULL DEFAULT 'কুপন ডিসকাউন্ট সিস্টেম';
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS offers_guide_coupon_body TEXT NOT NULL DEFAULT '';
  ALTER TABLE settings ADD COLUMN IF NOT EXISTS offers_guide_note VARCHAR(400) NOT NULL DEFAULT '';

  UPDATE settings
    SET marquee_text = 'রেফার করে আয় করুন বিশেষ % কমিশন এবং কুপন কোডে উপভোগ করুন আকর্ষণীয় % ছাড়! বিস্তারিত জানতে ক্লিক করুন →',
        marquee_url = '/offers-guide'
    WHERE id = 1
      AND BTRIM(COALESCE(marquee_text, '')) = ''
      AND BTRIM(COALESCE(marquee_url, '/offers-guide')) = '/offers-guide';
END $$;
`;

async function bootstrapPostgresSchema(pool) {
  const client = await pool.connect();
  try {
    for (const stmt of SCHEMA_STATEMENTS) {
      await client.query(stmt);
    }
    await client.query(BDT_SCHEMA_MIGRATION_SQL);
    await client.query(HERO_SLIDER_MIGRATION_SQL);
    await client.query(HEADER_NAV_MIGRATION_SQL);
    await client.query(COUPON_SCOPING_MIGRATION_SQL);
    await client.query(SOCIAL_LINKS_ICON_MIGRATION_SQL);
    await client.query(FLASH_SALE_MIGRATION_SQL);
    await client.query(MARQUEE_AND_OFFERS_GUIDE_MIGRATION_SQL);

    // Seed default settings row if absent
    await client.query(
      `INSERT INTO settings (
        id, site_name, site_title, site_description, header_announcement,
        header_cta_label, nav_home_label, nav_checkout_label, nav_track_label,
        nav_referral_label, show_announcement, show_checkout_link, show_track_link,
        show_referral_link, footer_copyright, footer_about, contact_phone, contact_address,
        delivery_note, currency_symbol, delivery_charge, privacy_policy, referral_order_amount, referral_commission
      ) VALUES (
        1, $1, $2, $3, $4, $5, $6, $7, $8, $9,
        $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23
      ) ON CONFLICT (id) DO NOTHING`,
      [
        DEFAULT_SETTINGS.site_name,
        DEFAULT_SETTINGS.site_title,
        DEFAULT_SETTINGS.site_description,
        DEFAULT_SETTINGS.header_announcement,
        DEFAULT_SETTINGS.header_cta_label,
        DEFAULT_SETTINGS.nav_home_label,
        DEFAULT_SETTINGS.nav_checkout_label,
        DEFAULT_SETTINGS.nav_track_label,
        DEFAULT_SETTINGS.nav_referral_label,
        DEFAULT_SETTINGS.show_announcement,
        DEFAULT_SETTINGS.show_checkout_link,
        DEFAULT_SETTINGS.show_track_link,
        DEFAULT_SETTINGS.show_referral_link,
        DEFAULT_SETTINGS.footer_copyright,
        DEFAULT_SETTINGS.footer_about,
        DEFAULT_SETTINGS.contact_phone,
        DEFAULT_SETTINGS.contact_address,
        DEFAULT_SETTINGS.delivery_note,
        DEFAULT_SETTINGS.currency_symbol,
        DEFAULT_SETTINGS.delivery_charge,
        DEFAULT_PRIVACY_POLICY,
        DEFAULT_SETTINGS.referral_order_amount,
        DEFAULT_SETTINGS.referral_commission,
      ]
    );

    // Backfill default privacy_policy only if empty
    await client.query(
      `UPDATE settings SET privacy_policy = $1 WHERE id = 1 AND BTRIM(COALESCE(privacy_policy, '')) = ''`,
      [DEFAULT_PRIVACY_POLICY]
    );

    // Migrate existing whatsapp_number into social_links if social_links is empty
    const { rows: socialCountRows } = await client.query(
      'SELECT COUNT(*)::int AS count FROM social_links'
    );
    if (socialCountRows[0].count === 0) {
      const { rows: settingRows } = await client.query(
        'SELECT whatsapp_number, contact_phone FROM settings WHERE id = 1 LIMIT 1'
      );
      const rawWa = String(settingRows[0]?.whatsapp_number || '').trim();
      const waUrl = rawWa ? formatWhatsAppUrl(rawWa) : '';
      if (waUrl) {
        await client.query(
          `INSERT INTO social_links (platform, label, url, is_active, sort_order)
           VALUES ('whatsapp', 'হোয়াটসঅ্যাপ', $1, TRUE, 1)`,
          [waUrl]
        );
      }
    }

    const { rows: oldSeedCheck } = await client.query(`
      SELECT
        (SELECT COUNT(*)::int FROM orders) AS order_count,
        (SELECT COUNT(*)::int FROM products) AS prod_count,
        (SELECT COUNT(*)::int FROM products WHERE sku LIKE 'KV-%') AS kv_prod_count
    `);
    const isOldPlaceholderCatalog =
      oldSeedCheck[0].order_count === 0 &&
      oldSeedCheck[0].prod_count > 0 &&
      oldSeedCheck[0].prod_count === oldSeedCheck[0].kv_prod_count;

    if (isOldPlaceholderCatalog) {
      await client.query('DELETE FROM products');
      await client.query('DELETE FROM subcategories');
      await client.query('DELETE FROM categories');
    }

    const { rows: catCountRows } = await client.query(
      'SELECT COUNT(*)::int AS count FROM categories'
    );
    if (catCountRows[0].count === 0) {
      for (const cat of SEED_CATEGORIES) {
        await client.query(
          `INSERT INTO categories (name, slug, description, logo_icon, logo_url, display_order)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT DO NOTHING`,
          [cat.name, cat.slug, cat.description, cat.logo_icon, cat.logo_url, cat.display_order]
        );
      }
    }

    await client.query(
      `INSERT INTO categories (name, slug, description, logo_icon, logo_url, display_order)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT DO NOTHING`,
      [
        'সকল ক্যাটাগরি',
        'all-categories',
        'সব ক্যাটাগরি ও সাব-ক্যাটাগরির সকল পণ্য এক জায়গায় দেখুন।',
        'Grid',
        '',
        -1,
      ]
    );

    const { rows: allCatRows } = await client.query('SELECT id, slug FROM categories');
    const catIdBySlug = new Map(allCatRows.map((r) => [r.slug, r.id]));

    const { rows: subCountRows } = await client.query(
      'SELECT COUNT(*)::int AS count FROM subcategories'
    );
    if (subCountRows[0].count === 0) {
      for (const sub of SEED_SUBCATEGORIES) {
        const categoryId = catIdBySlug.get(sub.category_slug);
        if (!categoryId) continue;
        await client.query(
          `INSERT INTO subcategories (category_id, name, slug, logo_icon, logo_url)
           VALUES ($1, $2, $3, $4, $5)`,
          [categoryId, sub.name, sub.slug, sub.logo_icon, sub.logo_url]
        );
      }
    }

    const { rows: allSubRows } = await client.query('SELECT id, slug FROM subcategories');
    const subIdBySlug = new Map(allSubRows.map((r) => [r.slug, r.id]));

    const { rows: prodCountRows } = await client.query(
      'SELECT COUNT(*)::int AS count FROM products'
    );
    if (prodCountRows[0].count === 0) {
      for (const prod of SEED_PRODUCTS) {
        const categoryId = catIdBySlug.get(prod.category_slug);
        const subcategoryId = subIdBySlug.get(prod.subcategory_slug) || null;
        if (!categoryId) continue;
        await client.query(
          `INSERT INTO products (
             category_id, subcategory_id, name, english_name, slug, sku,
             short_description, description,
             price, stock, image_url, is_featured, is_active
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
          [
            categoryId,
            subcategoryId,
            prod.name,
            prod.english_name || '',
            prod.slug,
            prod.sku,
            prod.short_description || prod.description || '',
            prod.description,
            prod.price,
            prod.stock,
            prod.image_url,
            prod.is_featured,
            prod.is_active,
          ]
        );
      }
    } else {
      for (const prod of SEED_PRODUCTS) {
        if (prod.english_name) {
          await client.query(
            `UPDATE products SET english_name = $1 WHERE sku = $2 AND english_name = ''`,
            [prod.english_name, prod.sku]
          );
        }
        if (prod.short_description) {
          await client.query(
            `UPDATE products SET short_description = $1 WHERE sku = $2 AND (short_description IS NULL OR BTRIM(short_description) = '')`,
            [prod.short_description, prod.sku]
          );
        }
      }
    }

    const { rows: allProdRows } = await client.query(
      'SELECT id, sku, name, price FROM products'
    );
    const prodBySku = new Map(allProdRows.map((r) => [r.sku, r]));

    const { rows: orderCountRows } = await client.query(
      'SELECT COUNT(*)::int AS count FROM orders'
    );
    if (orderCountRows[0].count === 0 && prodBySku.size > 0) {
      for (const seedOrder of SEED_ORDERS) {
        let subtotal = 0;
        const resolvedItems = [];
        for (const item of seedOrder.items) {
          const p = prodBySku.get(item.sku);
          if (!p) continue;
          const unitPrice = roundMoney(Number(p.price));
          const lineTotal = roundMoney(unitPrice * item.quantity);
          subtotal = roundMoney(subtotal + lineTotal);
          resolvedItems.push({
            product_id: p.id,
            product_name: p.name,
            unit_price: unitPrice,
            quantity: item.quantity,
            line_total: lineTotal,
          });
        }
        if (resolvedItems.length === 0) continue;

        const deliveryCharge = 0;
        const total = roundMoney(subtotal + deliveryCharge);
        const orderRes = await client.query(
          `INSERT INTO orders (
             order_number, customer_name, customer_phone, delivery_address,
             order_notes, payment_method, status, subtotal, delivery_charge, total
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           RETURNING id`,
          [
            seedOrder.order_number,
            seedOrder.customer_name,
            seedOrder.customer_phone,
            seedOrder.delivery_address,
            seedOrder.order_notes,
            seedOrder.payment_method,
            seedOrder.status,
            subtotal,
            deliveryCharge,
            total,
          ]
        );
        if (!orderRes.rows[0]) continue;
        const orderId = orderRes.rows[0].id;
        for (const li of resolvedItems) {
          await client.query(
            `INSERT INTO order_items (
               order_id, product_id, product_name, unit_price, quantity, line_total
             )
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [
              orderId,
              li.product_id,
              li.product_name,
              li.unit_price,
              li.quantity,
              li.line_total,
            ]
          );
        }
      }
    }

    const { rows: slideCountRows } = await client.query(
      'SELECT COUNT(*)::int AS count FROM hero_slides'
    );
    if (slideCountRows[0].count === 0) {
      const fallbackProd = allProdRows[0] || null;
      for (const slide of SEED_HERO_SLIDES) {
        const matchedProd = prodBySku.get(slide.product_sku) || fallbackProd;
        await client.query(
          `INSERT INTO hero_slides (image_url, product_id, display_order)
           VALUES ($1, $2, $3)`,
          [slide.image_url, matchedProd ? matchedProd.id : null, slide.display_order]
        );
      }
    }
  } finally {
    client.release();
  }
}

export async function getPostgresPool() {
  const url = (process.env.DATABASE_URL || '').trim();
  if (!url) {
    return null;
  }

  try {
    if (!globalDb.__PB_PG_POOL__) {
      globalDb.__PB_PG_POOL__ = createPool(url);
    }
    if (!globalDb.__PB_PG_READY__) {
      globalDb.__PB_PG_READY__ = bootstrapPostgresSchema(globalDb.__PB_PG_POOL__);
    }
    await globalDb.__PB_PG_READY__;
    globalDb.__PB_PG_LAST_ERROR__ = null;
    return globalDb.__PB_PG_POOL__;
  } catch (err) {
    const msg = err?.message || String(err);
    console.error('[db] PostgreSQL connection failed (failing closed, no silent memory fallback):', msg);
    globalDb.__PB_PG_LAST_ERROR__ = msg;
    globalDb.__PB_PG_READY__ = null;
    const dbErr = new Error('ডেটাবেস সংযোগ এই মুহূর্তে উপলব্ধ নেই। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।');
    dbErr.status = 503;
    dbErr.cause = err;
    throw dbErr;
  }
}
