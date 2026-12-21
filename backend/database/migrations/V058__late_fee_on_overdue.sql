-- V058: Late-fee charge type and tracking column (BIL-09)
-- Allows the nightly status job to auto-apply a late fee line to overdue invoices
-- when the building's billing_settings.late_fee_pct > 0.

ALTER TABLE invoice_items DROP CONSTRAINT ck_iitems_type;
ALTER TABLE invoice_items ADD CONSTRAINT ck_iitems_type
  CHECK (charge_type IN ('rent','maintenance','electricity','water','parking','late_fee','cam','fit_out','deposit','other'));

ALTER TABLE invoices ADD COLUMN late_fee_applied_at DATETIME(6) NULL AFTER deleted_at;
