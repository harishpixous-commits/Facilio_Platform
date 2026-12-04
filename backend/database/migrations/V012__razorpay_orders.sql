-- ============================================================================
-- Facilio | V012 - Razorpay order reference on product orders
-- ============================================================================

ALTER TABLE demo_orders
  ADD COLUMN razorpay_order_id VARCHAR(190) NULL AFTER payment_provider,
  ADD KEY ix_demo_orders_razorpay (razorpay_order_id);
