ALTER TABLE demo_orders
  ADD COLUMN razorpay_order_id VARCHAR(190) NULL;

CREATE INDEX IF NOT EXISTS ix_demo_orders_razorpay ON demo_orders (razorpay_order_id);
