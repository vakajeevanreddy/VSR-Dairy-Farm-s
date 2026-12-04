-- VSR Dairy Farms — Real-Time SMS Notifications & Online Payment Gateway Hardening (003)
-- Run in Supabase SQL Editor after 002_security_and_consistency_hardening.sql

-- 1. Allow 'SMS' channel in notifications_log for live Fast2SMS / MSG91 / Twilio alerts
ALTER TABLE notifications_log
  DROP CONSTRAINT IF EXISTS notifications_log_channel_check;

ALTER TABLE notifications_log
  ADD CONSTRAINT notifications_log_channel_check
  CHECK (channel IN ('IN_APP', 'SMS', 'WHATSAPP_CLOUD', 'EMAIL'));

-- 2. Re-ensure payment_transactions.status allows UTR_SUBMITTED (idempotent)
ALTER TABLE payment_transactions
  DROP CONSTRAINT IF EXISTS payment_transactions_status_check;

ALTER TABLE payment_transactions
  ADD CONSTRAINT payment_transactions_status_check
  CHECK (status IN ('PENDING', 'UTR_SUBMITTED', 'VERIFIED', 'FAILED', 'REFUNDED'));

-- 3. Helpful index for notification delivery monitoring in Admin Console
CREATE INDEX IF NOT EXISTS idx_notifications_channel_status_created
  ON notifications_log(channel, delivery_status, created_at DESC);
