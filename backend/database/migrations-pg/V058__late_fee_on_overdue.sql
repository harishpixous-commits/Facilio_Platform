ALTER TABLE invoice_items
  DROP CONSTRAINT ck_iitems_type;

ALTER TABLE invoice_items
  ADD CONSTRAINT ck_iitems_type
  CHECK (charge_type IN ('rent','maintenance','electricity','water','parking','late_fee','cam','fit_out','deposit','other'));

ALTER TABLE invoices
  ADD COLUMN late_fee_applied_at TIMESTAMP(6) NULL;
