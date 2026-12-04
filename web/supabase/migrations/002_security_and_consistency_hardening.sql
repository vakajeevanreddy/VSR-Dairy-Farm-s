-- VSR Dairy Farms — Production Readiness, Security & Consistency Migration (002)
-- Run in Supabase SQL Editor after 001_initial_ecommerce_schema.sql

-- 1. Server-side Mobile OTP Challenges (Prevents client-side OTP bypass & replay)
CREATE TABLE IF NOT EXISTS otp_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone TEXT NOT NULL CHECK (phone ~ '^[6-9][0-9]{9}$'),
  otp_hash TEXT NOT NULL,
  otp_salt TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_challenges_phone_created
  ON otp_challenges(phone, created_at DESC);

-- 2. Admin & Financial Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_role TEXT NOT NULL,
  actor_sub TEXT NOT NULL,
  action TEXT NOT NULL,
  target_id TEXT NOT NULL DEFAULT '',
  details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created
  ON audit_logs(created_at DESC);

-- 3. Expand payment_transactions.status to support customer-submitted UTR awaiting owner check
ALTER TABLE payment_transactions
  DROP CONSTRAINT IF EXISTS payment_transactions_status_check;

ALTER TABLE payment_transactions
  ADD CONSTRAINT payment_transactions_status_check
  CHECK (status IN ('PENDING', 'UTR_SUBMITTED', 'VERIFIED', 'FAILED', 'REFUNDED'));

-- 4. Format Constraints for Integrity
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_customers_phone_format'
  ) THEN
    ALTER TABLE customers ADD CONSTRAINT chk_customers_phone_format CHECK (phone ~ '^[6-9][0-9]{9}$');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_orders_pin_format'
  ) THEN
    ALTER TABLE orders ADD CONSTRAINT chk_orders_pin_format CHECK (pin_code ~ '^[0-9]{6}$');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_subscriptions_pin_format'
  ) THEN
    ALTER TABLE subscriptions ADD CONSTRAINT chk_subscriptions_pin_format CHECK (pin_code ~ '^[0-9]{6}$');
  END IF;
END $$;

-- 5. Prevent duplicate active/processed refund requests per order
CREATE UNIQUE INDEX IF NOT EXISTS uidx_refund_requests_active_order
  ON refund_requests(order_number)
  WHERE status IN ('REQUESTED', 'APPROVED', 'PROCESSED');

-- 6. Production Query Performance Indexes
CREATE INDEX IF NOT EXISTS idx_orders_created_at
  ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_phone_created
  ON orders(customer_phone, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order_number
  ON order_items(order_number);
CREATE INDEX IF NOT EXISTS idx_order_items_product_id
  ON order_items(product_id);
CREATE INDEX IF NOT EXISTS idx_order_timeline_order_created
  ON order_timeline(order_number, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_payments_status_created
  ON payment_transactions(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_refunds_order_status
  ON refund_requests(order_number, status);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread
  ON notifications_log(recipient_contact, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enquiries_status_created
  ON enquiries(status, created_at DESC);

-- 7. Atomic Stock Decrement & Restore RPCs (Prevents race-condition overselling)
CREATE OR REPLACE FUNCTION decrement_product_stock(p_product_id TEXT, p_qty INTEGER)
RETURNS TABLE(id TEXT, name TEXT, stock_qty INTEGER, low_stock_threshold INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF p_qty IS NULL OR p_qty <= 0 THEN
    RAISE EXCEPTION 'Quantity must be positive';
  END IF;

  RETURN QUERY
  UPDATE products
  SET stock_qty = products.stock_qty - p_qty,
      updated_at = NOW()
  WHERE products.id = p_product_id
    AND products.is_available = TRUE
    AND products.stock_qty >= p_qty
  RETURNING products.id, products.name, products.stock_qty, products.low_stock_threshold;
END;
$$;

CREATE OR REPLACE FUNCTION restore_product_stock(p_product_id TEXT, p_qty INTEGER)
RETURNS TABLE(id TEXT, stock_qty INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF p_qty IS NULL OR p_qty <= 0 THEN
    RETURN;
  END IF;

  RETURN QUERY
  UPDATE products
  SET stock_qty = products.stock_qty + p_qty,
      updated_at = NOW()
  WHERE products.id = p_product_id
  RETURNING products.id, products.stock_qty;
END;
$$;

-- 8. Consistent updated_at trigger across mutable tables
CREATE OR REPLACE FUNCTION set_updated_at_timestamp()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_products_updated_at ON products;
CREATE TRIGGER trg_products_updated_at BEFORE UPDATE ON products
FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();

DROP TRIGGER IF EXISTS trg_orders_updated_at ON orders;
CREATE TRIGGER trg_orders_updated_at BEFORE UPDATE ON orders
FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();

DROP TRIGGER IF EXISTS trg_subscriptions_updated_at ON subscriptions;
CREATE TRIGGER trg_subscriptions_updated_at BEFORE UPDATE ON subscriptions
FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();

DROP TRIGGER IF EXISTS trg_refunds_updated_at ON refund_requests;
CREATE TRIGGER trg_refunds_updated_at BEFORE UPDATE ON refund_requests
FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();
