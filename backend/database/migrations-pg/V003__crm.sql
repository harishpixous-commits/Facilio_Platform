CREATE TABLE IF NOT EXISTS customers (
  id                  CHAR(36)     NOT NULL,
  org_id              CHAR(36)     NOT NULL,
  customer_no         VARCHAR(20)  NOT NULL,
  name                VARCHAR(160) NOT NULL,
  industry            VARCHAR(60)  NULL,
  status              VARCHAR(20)  NOT NULL DEFAULT 'prospect',
  employees           INT          NULL,
  registration_id     VARCHAR(30)  NULL,
  verification_status VARCHAR(15)  NOT NULL DEFAULT 'pending',
  verified_by         CHAR(36)     NULL,
  gstin               VARCHAR(20)  NULL,
  pan                 VARCHAR(12)  NULL,
  billing_address     TEXT         NULL,
  renewal_date        DATE         NULL,
  payment_standing    VARCHAR(20)  NOT NULL DEFAULT 'pending',
  created_at          TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by          CHAR(36)     NULL,
  archived_at         TIMESTAMP(6)  NULL,
  deleted_at          TIMESTAMP(6)  NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_customers_no UNIQUE (org_id, customer_no),
  CONSTRAINT fk_customers_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT ck_customers_status CHECK (status IN ('prospect','active','inactive')),
  CONSTRAINT ck_customers_verify CHECK (verification_status IN ('pending','verified','rejected')),
  CONSTRAINT ck_customers_standing CHECK (payment_standing IN ('paid','pending','overdue'))
);

CREATE INDEX IF NOT EXISTS ix_customers_status ON customers (org_id, status);

CREATE INDEX IF NOT EXISTS ix_customers_renewal ON customers (renewal_date);

CREATE TABLE IF NOT EXISTS customer_contacts (
  id          CHAR(36)     NOT NULL,
  org_id      CHAR(36)     NOT NULL,
  customer_id CHAR(36)     NOT NULL,
  name        VARCHAR(120) NOT NULL,
  designation VARCHAR(80)  NULL,
  email       VARCHAR(160) NULL,
  phone       VARCHAR(20)  NULL,
  is_primary  SMALLINT   NOT NULL DEFAULT 0,
  created_at  TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by  CHAR(36)     NULL,
  archived_at TIMESTAMP(6)  NULL,
  deleted_at  TIMESTAMP(6)  NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_contacts_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_contacts_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ix_contacts_customer ON customer_contacts (customer_id);

CREATE TABLE IF NOT EXISTS customer_registrations (
  id             CHAR(36)     NOT NULL,
  org_id         CHAR(36)     NOT NULL,
  company_name   VARCHAR(160) NOT NULL,
  contact_name   VARCHAR(120) NOT NULL,
  email          VARCHAR(160) NOT NULL,
  phone          VARCHAR(20)  NOT NULL,
  documents_json JSONB         NULL,
  status         VARCHAR(20)  NOT NULL DEFAULT 'pending',
  reviewed_by    CHAR(36)     NULL,
  review_note    VARCHAR(400) NULL,
  customer_id    CHAR(36)     NULL,
  created_at     TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by     CHAR(36)     NULL,
  archived_at    TIMESTAMP(6)  NULL,
  deleted_at     TIMESTAMP(6)  NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_reg_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_reg_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
  CONSTRAINT ck_reg_status CHECK (status IN ('pending','approved','rejected'))
);

CREATE INDEX IF NOT EXISTS ix_reg_status ON customer_registrations (org_id, status);

CREATE TABLE IF NOT EXISTS lead_sources (
  id         CHAR(36)    NOT NULL,
  org_id     CHAR(36)    NOT NULL,
  name       VARCHAR(60) NOT NULL,
  channel    VARCHAR(20) NULL,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT uq_sources_name UNIQUE (org_id, name),
  CONSTRAINT fk_sources_org FOREIGN KEY (org_id) REFERENCES organizations(id)
);

CREATE TABLE IF NOT EXISTS leads (
  id                   CHAR(36)      NOT NULL,
  org_id               CHAR(36)      NOT NULL,
  customer_id          CHAR(36)      NULL,
  company_name         VARCHAR(160)  NOT NULL,
  contact_name         VARCHAR(120)  NOT NULL,
  phone                VARCHAR(20)   NULL,
  email                VARCHAR(160)  NULL,
  requirement          VARCHAR(300)  NULL,
  estimated_value      DECIMAL(14,2) NOT NULL DEFAULT 0,
  stage                VARCHAR(24)   NOT NULL DEFAULT 'new',
  lost_reason          VARCHAR(300)  NULL,
  source_id            CHAR(36)      NULL,
  owner_id             CHAR(36)      NULL,
  ai_score             SMALLINT      NULL,
  next_follow_up_at    TIMESTAMP(6)   NULL,
  converted_customer_id CHAR(36)     NULL,
  created_at           TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by           CHAR(36)      NULL,
  archived_at          TIMESTAMP(6)   NULL,
  deleted_at           TIMESTAMP(6)   NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_leads_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_leads_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
  CONSTRAINT fk_leads_source FOREIGN KEY (source_id) REFERENCES lead_sources(id) ON DELETE SET NULL,
  CONSTRAINT fk_leads_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT ck_leads_stage CHECK (stage IN ('new','contacted','qualified','requirement_received','quotation_sent','negotiation','won','lost'))
);

CREATE INDEX IF NOT EXISTS ix_leads_stage ON leads (org_id, stage);

CREATE INDEX IF NOT EXISTS ix_leads_followup ON leads (next_follow_up_at);

CREATE TABLE IF NOT EXISTS lead_activities (
  id            CHAR(36)     NOT NULL,
  org_id        CHAR(36)     NOT NULL,
  lead_id       CHAR(36)     NOT NULL,
  activity_type VARCHAR(20)  NOT NULL,
  summary       VARCHAR(400) NOT NULL,
  occurred_at   TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  by_user       CHAR(36)     NULL,
  created_at    TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_activities_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_activities_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
  CONSTRAINT ck_activities_type CHECK (activity_type IN ('call','whatsapp','email','note','visit','stage_change'))
);

CREATE INDEX IF NOT EXISTS ix_activities_lead ON lead_activities (lead_id);

CREATE TABLE IF NOT EXISTS lead_import_items (
  id                  CHAR(36)    NOT NULL,
  org_id              CHAR(36)    NOT NULL,
  source_kind         VARCHAR(20) NOT NULL,
  file_id             CHAR(36)    NULL,
  extracted_json      JSONB        NULL,
  ai_status           VARCHAR(20) NOT NULL DEFAULT 'ready',
  recommendation      VARCHAR(40) NULL,
  matched_lead_id     CHAR(36)    NULL,
  matched_customer_id CHAR(36)    NULL,
  review_state        VARCHAR(20) NOT NULL DEFAULT 'new',
  created_at          TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by          CHAR(36)    NULL,
  archived_at         TIMESTAMP(6) NULL,
  deleted_at          TIMESTAMP(6) NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_import_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_import_file FOREIGN KEY (file_id) REFERENCES files(id) ON DELETE SET NULL,
  CONSTRAINT ck_import_kind CHECK (source_kind IN ('business_card','pdf','image','drive')),
  CONSTRAINT ck_import_ai CHECK (ai_status IN ('ready','duplicate_found','needs_verification','existing_customer')),
  CONSTRAINT ck_import_review CHECK (review_state IN ('new','flagged','added','dismissed'))
);

CREATE INDEX IF NOT EXISTS ix_import_state ON lead_import_items (org_id, review_state);

CREATE TABLE IF NOT EXISTS site_visits (
  id           CHAR(36)     NOT NULL,
  org_id       CHAR(36)     NOT NULL,
  lead_id      CHAR(36)     NOT NULL,
  space_id     CHAR(36)     NULL,
  scheduled_at TIMESTAMP(6)  NOT NULL,
  host_user_id CHAR(36)     NULL,
  status       VARCHAR(20)  NOT NULL DEFAULT 'scheduled',
  notes        VARCHAR(400) NULL,
  created_at   TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by   CHAR(36)     NULL,
  archived_at  TIMESTAMP(6)  NULL,
  deleted_at   TIMESTAMP(6)  NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_visits_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_visits_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
  CONSTRAINT ck_visits_status CHECK (status IN ('scheduled','done','cancelled','no_show'))
);

CREATE INDEX IF NOT EXISTS ix_visits_lead ON site_visits (lead_id);

CREATE TABLE IF NOT EXISTS tenant_requests (
  id                  CHAR(36)     NOT NULL,
  org_id              CHAR(36)     NOT NULL,
  customer_id         CHAR(36)     NOT NULL,
  category            VARCHAR(30)  NOT NULL,
  priority            VARCHAR(10)  NOT NULL DEFAULT 'medium',
  description         TEXT         NOT NULL,
  status              VARCHAR(20)  NOT NULL DEFAULT 'open',
  maintenance_task_id CHAR(36)     NULL,
  resolved_at         TIMESTAMP(6)  NULL,
  created_at          TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by          CHAR(36)     NULL,
  archived_at         TIMESTAMP(6)  NULL,
  deleted_at          TIMESTAMP(6)  NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_treq_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_treq_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  CONSTRAINT ck_treq_category CHECK (category IN ('water','electrical','hvac','noise','parking','additional_space','other')),
  CONSTRAINT ck_treq_priority CHECK (priority IN ('low','medium','high','critical')),
  CONSTRAINT ck_treq_status CHECK (status IN ('open','in_progress','resolved','closed'))
);

CREATE INDEX IF NOT EXISTS ix_treq_status ON tenant_requests (org_id, status);
