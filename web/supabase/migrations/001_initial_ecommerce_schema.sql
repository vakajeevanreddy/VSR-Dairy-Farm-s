-- VSR Dairy Farms (Since 1980) — E-Commerce Production PostgreSQL Migration
-- Compatible with Supabase Postgres

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS app_admin_config (
  id TEXT PRIMARY KEY DEFAULT 'primary',
  passcode_hash TEXT NOT NULL,
  passcode_salt TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS customer_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_phone TEXT NOT NULL REFERENCES customers(phone) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Home',
  recipient_name TEXT NOT NULL,
  house_no TEXT NOT NULL,
  street_locality TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Kavali',
  pin_code TEXT NOT NULL,
  landmark TEXT NOT NULL DEFAULT '',
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_addresses_phone ON customer_addresses(customer_phone);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Milk', 'Paneer', 'Ghee', 'Curd')),
  short_description TEXT NOT NULL,
  full_description TEXT NOT NULL,
  storage_info TEXT NOT NULL,
  shelf_life TEXT NOT NULL,
  ingredients TEXT NOT NULL,
  freshness_note TEXT NOT NULL DEFAULT 'Chilled within minutes of milking at 4°C',
  nutrition_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  half_label TEXT NOT NULL,
  half_price_inr INTEGER NOT NULL CHECK (half_price_inr > 0),
  full_label TEXT NOT NULL,
  full_price_inr INTEGER NOT NULL CHECK (full_price_inr > 0),
  stock_qty INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 10,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  customer_phone TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT NOT NULL DEFAULT '',
  comment TEXT NOT NULL,
  verified_purchase BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_reviews_product ON product_reviews(product_id);

CREATE TABLE IF NOT EXISTS wishlist_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_phone TEXT NOT NULL,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (customer_phone, product_id)
);

CREATE TABLE IF NOT EXISTS orders (
  order_number TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT NOT NULL DEFAULT '',
  house_no TEXT NOT NULL,
  street_locality TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Kavali',
  pin_code TEXT NOT NULL,
  delivery_notes TEXT NOT NULL DEFAULT '',
  payment_method TEXT NOT NULL CHECK (payment_method IN ('UPI', 'COD')),
  payment_status TEXT NOT NULL DEFAULT 'PENDING',
  order_status TEXT NOT NULL DEFAULT 'PLACED'
    CHECK (order_status IN ('PLACED', 'CONFIRMED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED')),
  coupon_code TEXT NOT NULL DEFAULT '',
  subtotal_inr INTEGER NOT NULL CHECK (subtotal_inr >= 0),
  discount_inr INTEGER NOT NULL DEFAULT 0 CHECK (discount_inr >= 0),
  delivery_fee_inr INTEGER NOT NULL DEFAULT 0 CHECK (delivery_fee_inr >= 0),
  total_inr INTEGER NOT NULL CHECK (total_inr >= 0),
  rider_name TEXT NOT NULL DEFAULT 'Suresh (VSR Rider)',
  rider_phone TEXT NOT NULL DEFAULT '+91 81437 13538',
  tracking_checkpoint TEXT NOT NULL DEFAULT 'Sai Baba Temple Hub, Kavali (Order Queued)',
  eta_minutes INTEGER NOT NULL DEFAULT 20,
  distance_km NUMERIC(6,2) NOT NULL DEFAULT 1.5,
  delivery_progress NUMERIC(4,2) NOT NULL DEFAULT 0.14,
  rider_lat NUMERIC(9,6),
  rider_lng NUMERIC(9,6),
  cancellation_reason TEXT NOT NULL DEFAULT '',
  refund_status TEXT NOT NULL DEFAULT 'NONE'
    CHECK (refund_status IN ('NONE', 'REQUESTED', 'APPROVED', 'PROCESSED', 'REJECTED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(customer_phone);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(order_status);

CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL REFERENCES orders(order_number) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  product_name TEXT NOT NULL,
  variant_label TEXT NOT NULL,
  unit_price_inr INTEGER NOT NULL CHECK (unit_price_inr > 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total_inr INTEGER NOT NULL CHECK (line_total_inr >= 0)
);

CREATE TABLE IF NOT EXISTS order_timeline (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL REFERENCES orders(order_number) ON DELETE CASCADE,
  status TEXT NOT NULL,
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL REFERENCES orders(order_number) ON DELETE CASCADE,
  customer_phone TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  method TEXT NOT NULL CHECK (method IN ('UPI', 'COD')),
  amount_inr INTEGER NOT NULL CHECK (amount_inr >= 0),
  utr_number TEXT UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'VERIFIED', 'FAILED', 'REFUNDED')),
  receipt_number TEXT NOT NULL UNIQUE,
  signature_verified BOOLEAN NOT NULL DEFAULT FALSE,
  failure_reason TEXT NOT NULL DEFAULT '',
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_order ON payment_transactions(order_number);

CREATE TABLE IF NOT EXISTS refund_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL REFERENCES orders(order_number) ON DELETE CASCADE,
  customer_phone TEXT NOT NULL,
  amount_inr INTEGER NOT NULL CHECK (amount_inr >= 0),
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'REQUESTED' CHECK (status IN ('REQUESTED', 'APPROVED', 'PROCESSED', 'REJECTED')),
  admin_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_code TEXT NOT NULL UNIQUE,
  customer_phone TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  product_id TEXT NOT NULL REFERENCES products(id),
  product_name TEXT NOT NULL,
  variant_type TEXT NOT NULL CHECK (variant_type IN ('HALF', 'FULL')),
  variant_label TEXT NOT NULL,
  unit_price_inr INTEGER NOT NULL CHECK (unit_price_inr > 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  frequency TEXT NOT NULL CHECK (frequency IN ('DAILY', 'ALTERNATE_DAYS', 'WEEKLY', 'MONTHLY')),
  slot TEXT NOT NULL CHECK (slot IN ('MORNING', 'EVENING')),
  house_no TEXT NOT NULL,
  street_locality TEXT NOT NULL,
  pin_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED', 'CANCELLED')),
  start_date DATE NOT NULL,
  next_delivery_date DATE NOT NULL,
  next_renewal_date DATE NOT NULL,
  skipped_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  reminder_sent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_phone ON subscriptions(customer_phone);

CREATE TABLE IF NOT EXISTS notifications_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_role TEXT NOT NULL CHECK (recipient_role IN ('CUSTOMER', 'OWNER', 'ADMIN')),
  recipient_contact TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('IN_APP', 'WHATSAPP_CLOUD', 'EMAIL')),
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  delivery_status TEXT NOT NULL DEFAULT 'QUEUED',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  category TEXT NOT NULL,
  order_number TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed core VSR Dairy Farms buffalo dairy catalog (Since 1980)
INSERT INTO products (
  id, slug, name, category, short_description, full_description,
  storage_info, shelf_life, ingredients, freshness_note, nutrition_json,
  half_label, half_price_inr, full_label, full_price_inr, stock_qty, low_stock_threshold, is_available
) VALUES
(
  'prod_milk', 'fresh-buffalo-milk', 'Fresh Buffalo Milk', 'Milk',
  'Rich, creamy whole buffalo milk collected fresh every morning from our Kavali pasture.',
  'Thick, naturally creamy Murrah buffalo milk chilled immediately after morning and evening milking. Packed in tamper-evident VSR Milk Products packs for daily family nutrition, tea, coffee, and home curd setting.',
  'Keep refrigerated at 4°C or below. Boil gently before consumption.',
  '24-48 hours refrigerated',
  '100% Whole Buffalo Milk (No added water or preservatives)',
  'Milked twice daily in Kavali & rapidly chilled to 4°C',
  '{"servingSize":"100 ml","energyKcal":105,"proteinG":4.2,"fatG":7.5,"carbsG":4.9,"calciumMg":195}',
  '500 ml', 37, '1 Litre', 75, 60, 12, TRUE
),
(
  'prod_paneer', 'fresh-buffalo-paneer', 'Fresh Paneer', 'Paneer',
  'Soft, pillowy malai paneer crafted in small batches from rich buffalo milk.',
  'Hand-pressed fresh buffalo milk paneer with high protein density and a velvety bite that stays soft in curries, tikka grills, and home recipes without crumbling.',
  'Store chilled between 2°C and 4°C. Soak cubes in warm water for 10 mins before cooking.',
  '4 days refrigerated',
  'Whole Buffalo Milk Solids, Food-Grade Natural Citric Coagulant',
  'Small-batch pressed & chilled immediately near Sai Baba Temple Hub',
  '{"servingSize":"100 g","energyKcal":295,"proteinG":18.5,"fatG":22.0,"carbsG":3.4,"calciumMg":460}',
  '500 g', 225, '1 kg', 450, 32, 8, TRUE
),
(
  'prod_ghee', 'pure-buffalo-ghee', 'Pure Ghee', 'Ghee',
  'Aromatic, golden-granular traditional buffalo ghee slow-clarified for authentic taste.',
  'Slow-simmered cultured buffalo butter clarified into fragrant, danedar (granular) VSR Pure Ghee. Ideal for steamed rice, festival sweets, daily rotis, and wholesome home cooking.',
  'Store in a cool, dry place with the jar lid tightly closed. Always use a dry spoon.',
  '6 months at ambient temperature',
  '100% Clarified Cultured Buffalo Milk Fat',
  'Slow-clarified in small traditional batches from fresh farm butter',
  '{"servingSize":"100 g","energyKcal":895,"proteinG":0.0,"fatG":99.5,"carbsG":0.0,"calciumMg":0}',
  '500 g', 425, '1 kg', 850, 28, 6, TRUE
),
(
  'prod_curd', 'fresh-buffalo-curd', 'Fresh Curd', 'Curd',
  'Thick, naturally set creamy buffalo curd with mild sweetness and live cultures.',
  'Set fresh daily from full-cream buffalo milk using our heirloom farm starter culture. Smooth, dense texture ideal for meals, buttermilk, and refreshing lassi.',
  'Keep refrigerated at 4°C immediately upon delivery.',
  '3 days refrigerated',
  'Pasteurized Whole Buffalo Milk, Live Active Curd Cultures',
  'Set fresh daily overnight with live active starter cultures',
  '{"servingSize":"100 g","energyKcal":96,"proteinG":4.0,"fatG":6.8,"carbsG":4.5,"calciumMg":150}',
  '500 g', 45, '1 kg', 90, 45, 10, TRUE
)
ON CONFLICT (id) DO NOTHING;
