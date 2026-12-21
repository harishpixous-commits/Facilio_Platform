CREATE TABLE IF NOT EXISTS billing_settings (
  id                 CHAR(36)     NOT NULL,
  org_id             CHAR(36)     NOT NULL,
  building_id        CHAR(36)     NOT NULL,
  billing_cycle      VARCHAR(12)  NOT NULL DEFAULT 'monthly',
  invoice_prefix     VARCHAR(10)  NOT NULL DEFAULT 'INV',
  next_invoice_no    INT          NOT NULL DEFAULT 1,
  payment_due_days   INT          NOT NULL DEFAULT 10,
  late_fee_pct       DECIMAL(5,2) NOT NULL DEFAULT 0,
  gst_pct            DECIMAL(5,2) NOT NULL DEFAULT 18,
  auto_reminders     SMALLINT   NOT NULL DEFAULT 1,
  remind_before_days INT          NOT NULL DEFAULT 3,
  accepted_methods   JSONB         NULL,
  created_at         TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by         CHAR(36)     NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_billing_building UNIQUE (org_id, building_id),
  CONSTRAINT fk_bset_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_bset_building FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS invoices (
  id             CHAR(36)      NOT NULL,
  org_id         CHAR(36)      NOT NULL,
  invoice_no     VARCHAR(24)   NOT NULL,
  customer_id    CHAR(36)      NOT NULL,
  building_id    CHAR(36)      NOT NULL,
  lease_id       CHAR(36)      NULL,
  status         VARCHAR(20)   NOT NULL DEFAULT 'draft',
  bill_date      DATE          NOT NULL,
  due_date       DATE          NOT NULL,
  period_start   DATE          NULL,
  period_end     DATE          NULL,
  subtotal       DECIMAL(14,2) NOT NULL DEFAULT 0,
  discount_pct   DECIMAL(5,2)  NOT NULL DEFAULT 0,
  tax_amount     DECIMAL(14,2) NOT NULL DEFAULT 0,
  previous_due   DECIMAL(14,2) NOT NULL DEFAULT 0,
  grand_total    DECIMAL(14,2) NOT NULL DEFAULT 0,
  amount_paid    DECIMAL(14,2) NOT NULL DEFAULT 0,
  balance_due    DECIMAL(14,2) NOT NULL DEFAULT 0,
  notes_internal TEXT          NULL,
  pdf_file_id    CHAR(36)      NULL,
  approved_by    CHAR(36)      NULL,
  created_at     TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by     CHAR(36)      NULL,
  archived_at    TIMESTAMP(6)   NULL,
  deleted_at     TIMESTAMP(6)   NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_invoices_no UNIQUE (org_id, invoice_no),
  CONSTRAINT fk_inv_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_inv_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
  CONSTRAINT fk_inv_building FOREIGN KEY (building_id) REFERENCES buildings(id),
  CONSTRAINT fk_inv_lease FOREIGN KEY (lease_id) REFERENCES leases(id) ON DELETE SET NULL,
  CONSTRAINT ck_inv_status CHECK (status IN ('draft','sent','due','overdue','partially_paid','paid','cancelled'))
);

CREATE INDEX IF NOT EXISTS ix_invoices_status ON invoices (org_id, status, created_at);

CREATE INDEX IF NOT EXISTS ix_invoices_due ON invoices (due_date);

CREATE INDEX IF NOT EXISTS ix_invoices_customer ON invoices (customer_id);

CREATE TABLE IF NOT EXISTS invoice_items (
  id          CHAR(36)      NOT NULL,
  org_id      CHAR(36)      NOT NULL,
  invoice_id  CHAR(36)      NOT NULL,
  charge_type VARCHAR(30)   NOT NULL DEFAULT 'rent',
  description VARCHAR(200)  NOT NULL,
  quantity    DECIMAL(12,2) NOT NULL DEFAULT 1,
  rate        DECIMAL(12,2) NOT NULL DEFAULT 0,
  frequency   VARCHAR(12)   NOT NULL DEFAULT 'monthly',
  amount      DECIMAL(14,2) NOT NULL DEFAULT 0,
  space_id    CHAR(36)      NULL,
  sort_order  INT           NOT NULL DEFAULT 0,
  created_at  TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_iitems_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_iitems_invoice FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
  CONSTRAINT fk_iitems_space FOREIGN KEY (space_id) REFERENCES spaces(id) ON DELETE SET NULL,
  CONSTRAINT ck_iitems_type CHECK (charge_type IN ('rent','maintenance','electricity','water','parking','other'))
);

CREATE INDEX IF NOT EXISTS ix_iitems_invoice ON invoice_items (invoice_id);

CREATE TABLE IF NOT EXISTS payments (
  id              CHAR(36)      NOT NULL,
  org_id          CHAR(36)      NOT NULL,
  payment_no      VARCHAR(24)   NOT NULL,
  invoice_id      CHAR(36)      NULL,
  customer_id     CHAR(36)      NOT NULL,
  payment_for     VARCHAR(20)   NOT NULL DEFAULT 'monthly_rent',
  method          VARCHAR(20)   NOT NULL DEFAULT 'bank_transfer',
  amount          DECIMAL(14,2) NOT NULL DEFAULT 0,
  status          VARCHAR(20)   NOT NULL DEFAULT 'pending',
  paid_on         DATE          NULL,
  transaction_ref VARCHAR(60)   NULL,
  gateway_ref     VARCHAR(60)   NULL,
  notes_internal  TEXT          NULL,
  recorded_by     CHAR(36)      NULL,
  created_at      TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by      CHAR(36)      NULL,
  archived_at     TIMESTAMP(6)   NULL,
  deleted_at      TIMESTAMP(6)   NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_payments_no UNIQUE (org_id, payment_no),
  CONSTRAINT fk_pay_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_pay_invoice FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE SET NULL,
  CONSTRAINT fk_pay_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
  CONSTRAINT ck_pay_for CHECK (payment_for IN ('monthly_rent','maintenance','renovation','deposit','parking')),
  CONSTRAINT ck_pay_method CHECK (method IN ('bank_transfer','upi','online','cash','cheque','card')),
  CONSTRAINT ck_pay_status CHECK (status IN ('paid','pending','partial','overdue','failed'))
);

CREATE INDEX IF NOT EXISTS ix_payments_status ON payments (org_id, status, created_at);

CREATE INDEX IF NOT EXISTS ix_payments_invoice ON payments (invoice_id);

CREATE TABLE IF NOT EXISTS receipts (
  id          CHAR(36)    NOT NULL,
  org_id      CHAR(36)    NOT NULL,
  payment_id  CHAR(36)    NOT NULL,
  receipt_no  VARCHAR(24) NOT NULL,
  pdf_file_id CHAR(36)    NULL,
  created_at  TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by  CHAR(36)    NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_receipts_no UNIQUE (org_id, receipt_no),
  CONSTRAINT fk_rec_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_rec_payment FOREIGN KEY (payment_id) REFERENCES payments(id)
);

CREATE TABLE IF NOT EXISTS payment_reminders (
  id          CHAR(36)    NOT NULL,
  org_id      CHAR(36)    NOT NULL,
  invoice_id  CHAR(36)    NOT NULL,
  channel     VARCHAR(12) NOT NULL DEFAULT 'email',
  notice_no   SMALLINT    NOT NULL DEFAULT 1,
  assigned_to CHAR(36)    NULL,
  sent_at     TIMESTAMP(6) NULL,
  status      VARCHAR(12) NOT NULL DEFAULT 'pending',
  created_at  TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_prem_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_prem_invoice FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
  CONSTRAINT ck_prem_channel CHECK (channel IN ('email','sms','whatsapp')),
  CONSTRAINT ck_prem_status CHECK (status IN ('sent','failed','pending'))
);

CREATE INDEX IF NOT EXISTS ix_reminders_invoice ON payment_reminders (invoice_id);

CREATE TABLE IF NOT EXISTS refunds (
  id                  CHAR(36)      NOT NULL,
  org_id              CHAR(36)      NOT NULL,
  payment_id          CHAR(36)      NOT NULL,
  amount              DECIMAL(14,2) NOT NULL DEFAULT 0,
  reason              VARCHAR(300)  NOT NULL,
  approval_request_id CHAR(36)      NULL,
  status              VARCHAR(20)   NOT NULL DEFAULT 'pending',
  created_at          TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by          CHAR(36)      NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_refunds_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_refunds_payment FOREIGN KEY (payment_id) REFERENCES payments(id),
  CONSTRAINT ck_refunds_status CHECK (status IN ('pending','approved','paid','rejected'))
);

CREATE INDEX IF NOT EXISTS ix_refunds_payment ON refunds (payment_id);
