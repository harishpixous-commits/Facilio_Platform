CREATE TABLE IF NOT EXISTS quotations (
  id                CHAR(36)      NOT NULL,
  org_id            CHAR(36)      NOT NULL,
  quote_no          VARCHAR(24)   NOT NULL,
  customer_id       CHAR(36)      NOT NULL,
  lead_id           CHAR(36)      NULL,
  requirement_id    CHAR(36)      NULL,
  status            VARCHAR(20)   NOT NULL DEFAULT 'draft',
  building_id       CHAR(36)      NULL,
  space_id          CHAR(36)      NULL,
  lease_term_months INT           NULL,
  move_in_date      DATE          NULL,
  subtotal          DECIMAL(14,2) NOT NULL DEFAULT 0,
  discount_pct      DECIMAL(5,2)  NOT NULL DEFAULT 0,
  tax_amount        DECIMAL(14,2) NOT NULL DEFAULT 0,
  total             DECIMAL(14,2) NOT NULL DEFAULT 0,
  valid_until       DATE          NULL,
  owner_id          CHAR(36)      NULL,
  sent_via          VARCHAR(20)   NULL,
  sent_at           TIMESTAMP(6)   NULL,
  pdf_file_id       CHAR(36)      NULL,
  ai_recommendation TEXT          NULL,
  created_at        TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by        CHAR(36)      NULL,
  archived_at       TIMESTAMP(6)   NULL,
  deleted_at        TIMESTAMP(6)   NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_quotations_no UNIQUE (org_id, quote_no),
  CONSTRAINT fk_quot_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_quot_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
  CONSTRAINT fk_quot_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE SET NULL,
  CONSTRAINT fk_quot_building FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE SET NULL,
  CONSTRAINT fk_quot_space FOREIGN KEY (space_id) REFERENCES spaces(id) ON DELETE SET NULL,
  CONSTRAINT ck_quot_status CHECK (status IN ('requested','draft','sent','viewed','negotiation','ready','accepted','rejected','expired'))
);

CREATE INDEX IF NOT EXISTS ix_quotations_status ON quotations (org_id, status);

CREATE INDEX IF NOT EXISTS ix_quotations_customer ON quotations (customer_id);

CREATE TABLE IF NOT EXISTS quotation_items (
  id           CHAR(36)      NOT NULL,
  org_id       CHAR(36)      NOT NULL,
  quotation_id CHAR(36)      NOT NULL,
  charge_type  VARCHAR(30)   NOT NULL DEFAULT 'space_rent',
  description  VARCHAR(200)  NOT NULL,
  quantity     DECIMAL(12,2) NOT NULL DEFAULT 1,
  rate         DECIMAL(12,2) NOT NULL DEFAULT 0,
  frequency    VARCHAR(12)   NOT NULL DEFAULT 'monthly',
  amount       DECIMAL(14,2) NOT NULL DEFAULT 0,
  sort_order   INT           NOT NULL DEFAULT 0,
  created_at   TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_qitems_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_qitems_quotation FOREIGN KEY (quotation_id) REFERENCES quotations(id) ON DELETE CASCADE,
  CONSTRAINT ck_qitems_type CHECK (charge_type IN ('space_rent','maintenance','parking','deposit','other')),
  CONSTRAINT ck_qitems_freq CHECK (frequency IN ('monthly','quarterly','one_time'))
);

CREATE INDEX IF NOT EXISTS ix_qitems_quotation ON quotation_items (quotation_id);

CREATE TABLE IF NOT EXISTS quotation_followups (
  id           CHAR(36)     NOT NULL,
  org_id       CHAR(36)     NOT NULL,
  quotation_id CHAR(36)     NOT NULL,
  assigned_to  CHAR(36)     NULL,
  action       VARCHAR(30)  NOT NULL DEFAULT 'remind',
  due_at       TIMESTAMP(6)  NOT NULL,
  done_at      TIMESTAMP(6)  NULL,
  note         VARCHAR(300) NULL,
  created_at   TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_followups_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_followups_quotation FOREIGN KEY (quotation_id) REFERENCES quotations(id) ON DELETE CASCADE,
  CONSTRAINT ck_followups_action CHECK (action IN ('remind','escalate','call'))
);

CREATE INDEX IF NOT EXISTS ix_followups_due ON quotation_followups (due_at);

CREATE TABLE IF NOT EXISTS leases (
  id                CHAR(36)      NOT NULL,
  org_id            CHAR(36)      NOT NULL,
  lease_no          VARCHAR(24)   NOT NULL,
  customer_id       CHAR(36)      NOT NULL,
  quotation_id      CHAR(36)      NULL,
  status            VARCHAR(20)   NOT NULL DEFAULT 'draft',
  start_date        DATE          NOT NULL,
  end_date          DATE          NOT NULL,
  billing_cycle     VARCHAR(12)   NOT NULL DEFAULT 'monthly',
  monthly_rent      DECIMAL(14,2) NOT NULL DEFAULT 0,
  security_deposit  DECIMAL(14,2) NOT NULL DEFAULT 0,
  escalation_pct    DECIMAL(5,2)  NOT NULL DEFAULT 0,
  agreement_file_id CHAR(36)      NULL,
  renewal_of        CHAR(36)      NULL,
  created_at        TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by        CHAR(36)      NULL,
  archived_at       TIMESTAMP(6)   NULL,
  deleted_at        TIMESTAMP(6)   NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_leases_no UNIQUE (org_id, lease_no),
  CONSTRAINT fk_leases_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_leases_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
  CONSTRAINT fk_leases_quotation FOREIGN KEY (quotation_id) REFERENCES quotations(id) ON DELETE SET NULL,
  CONSTRAINT ck_leases_status CHECK (status IN ('draft','active','expiring','expired','terminated')),
  CONSTRAINT ck_leases_cycle CHECK (billing_cycle IN ('monthly','quarterly','annually'))
);

CREATE INDEX IF NOT EXISTS ix_leases_end ON leases (end_date);

CREATE INDEX IF NOT EXISTS ix_leases_status ON leases (org_id, status);

CREATE TABLE IF NOT EXISTS lease_spaces (
  id         CHAR(36)      NOT NULL,
  org_id     CHAR(36)      NOT NULL,
  lease_id   CHAR(36)      NOT NULL,
  space_id   CHAR(36)      NOT NULL,
  rent       DECIMAL(14,2) NOT NULL DEFAULT 0,
  from_date  DATE          NOT NULL,
  to_date    DATE          NULL,
  created_at TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_lspaces_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_lspaces_lease FOREIGN KEY (lease_id) REFERENCES leases(id) ON DELETE CASCADE,
  CONSTRAINT fk_lspaces_space FOREIGN KEY (space_id) REFERENCES spaces(id)
);

CREATE INDEX IF NOT EXISTS ix_lease_spaces_lease ON lease_spaces (lease_id);

CREATE INDEX IF NOT EXISTS ix_lease_spaces_space ON lease_spaces (space_id);

CREATE TABLE IF NOT EXISTS space_allocations (
  id                  CHAR(36)    NOT NULL,
  org_id              CHAR(36)    NOT NULL,
  customer_id         CHAR(36)    NOT NULL,
  quotation_id        CHAR(36)    NULL,
  space_id            CHAR(36)    NOT NULL,
  status              VARCHAR(20) NOT NULL DEFAULT 'draft',
  requirement_id      CHAR(36)    NULL,
  approval_request_id CHAR(36)    NULL,
  allocated_at        TIMESTAMP(6) NULL,
  created_at          TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by          CHAR(36)    NULL,
  archived_at         TIMESTAMP(6) NULL,
  deleted_at          TIMESTAMP(6) NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_alloc_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_alloc_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
  CONSTRAINT fk_alloc_space FOREIGN KEY (space_id) REFERENCES spaces(id),
  CONSTRAINT fk_alloc_quotation FOREIGN KEY (quotation_id) REFERENCES quotations(id) ON DELETE SET NULL,
  CONSTRAINT fk_alloc_approval FOREIGN KEY (approval_request_id) REFERENCES approval_requests(id) ON DELETE SET NULL,
  CONSTRAINT ck_alloc_status CHECK (status IN ('draft','pending_approval','allocated','rejected','cancelled'))
);

CREATE INDEX IF NOT EXISTS ix_alloc_space ON space_allocations (space_id);

CREATE INDEX IF NOT EXISTS ix_alloc_customer ON space_allocations (customer_id);

CREATE TABLE IF NOT EXISTS allocation_documents (
  id            CHAR(36)    NOT NULL,
  org_id        CHAR(36)    NOT NULL,
  allocation_id CHAR(36)    NOT NULL,
  doc_type      VARCHAR(40) NOT NULL,
  file_id       CHAR(36)    NOT NULL,
  verified      SMALLINT  NOT NULL DEFAULT 0,
  created_at    TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_allocdocs_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_allocdocs_allocation FOREIGN KEY (allocation_id) REFERENCES space_allocations(id) ON DELETE CASCADE,
  CONSTRAINT fk_allocdocs_file FOREIGN KEY (file_id) REFERENCES files(id)
);

CREATE INDEX IF NOT EXISTS ix_allocdocs_allocation ON allocation_documents (allocation_id);
