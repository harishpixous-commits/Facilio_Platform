CREATE TABLE IF NOT EXISTS asset_categories (
  id                  CHAR(36)    NOT NULL,
  org_id              CHAR(36)    NOT NULL,
  name                VARCHAR(60) NOT NULL,
  default_service_days INT        NULL,
  created_at          TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by          CHAR(36)    NULL,
  archived_at         TIMESTAMP(6) NULL,
  deleted_at          TIMESTAMP(6) NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_categories_name UNIQUE (org_id, name),
  CONSTRAINT fk_categories_org FOREIGN KEY (org_id) REFERENCES organizations(id)
);

CREATE TABLE IF NOT EXISTS vendors (
  id           CHAR(36)     NOT NULL,
  org_id       CHAR(36)     NOT NULL,
  name         VARCHAR(160) NOT NULL,
  service_type VARCHAR(60)  NULL,
  contact_name VARCHAR(120) NULL,
  phone        VARCHAR(20)  NULL,
  email        VARCHAR(160) NULL,
  gstin        VARCHAR(15)  NULL,
  status       VARCHAR(12)  NOT NULL DEFAULT 'active',
  created_at   TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by   CHAR(36)     NULL,
  archived_at  TIMESTAMP(6)  NULL,
  deleted_at   TIMESTAMP(6)  NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_vendors_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT ck_vendors_status CHECK (status IN ('active','inactive'))
);

CREATE INDEX IF NOT EXISTS ix_vendors_status ON vendors (org_id, status);

CREATE TABLE IF NOT EXISTS amc_contracts (
  id          CHAR(36)      NOT NULL,
  org_id      CHAR(36)      NOT NULL,
  vendor_id   CHAR(36)      NOT NULL,
  contract_no VARCHAR(30)   NULL,
  start_date  DATE          NOT NULL,
  end_date    DATE          NOT NULL,
  annual_cost DECIMAL(12,2) NOT NULL DEFAULT 0,
  terms       TEXT          NULL,
  created_at  TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by  CHAR(36)      NULL,
  archived_at TIMESTAMP(6)   NULL,
  deleted_at  TIMESTAMP(6)   NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_amc_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_amc_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id)
);

CREATE INDEX IF NOT EXISTS ix_amc_end ON amc_contracts (end_date);

CREATE TABLE IF NOT EXISTS assets (
  id                CHAR(36)      NOT NULL,
  org_id            CHAR(36)      NOT NULL,
  asset_code        VARCHAR(24)   NOT NULL,
  name              VARCHAR(160)  NOT NULL,
  category_id       CHAR(36)      NULL,
  building_id       CHAR(36)      NOT NULL,
  floor_id          CHAR(36)      NULL,
  space_id          CHAR(36)      NULL,
  location_text     VARCHAR(160)  NULL,
  pin_x             DECIMAL(6,3)  NULL,
  pin_y             DECIMAL(6,3)  NULL,
  brand_model       VARCHAR(120)  NULL,
  serial_no         VARCHAR(80)   NULL,
  status            VARCHAR(20)   NOT NULL DEFAULT 'active',
  assigned_to       CHAR(36)      NULL,
  assigned_team     VARCHAR(60)   NULL,
  purchase_date     DATE          NULL,
  purchase_value    DECIMAL(12,2) NULL,
  warranty_until    DATE          NULL,
  next_service_due  DATE          NULL,
  amc_id            CHAR(36)      NULL,
  created_at        TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by        CHAR(36)      NULL,
  archived_at       TIMESTAMP(6)   NULL,
  deleted_at        TIMESTAMP(6)   NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_assets_code UNIQUE (org_id, asset_code),
  CONSTRAINT fk_assets_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_assets_category FOREIGN KEY (category_id) REFERENCES asset_categories(id) ON DELETE SET NULL,
  CONSTRAINT fk_assets_building FOREIGN KEY (building_id) REFERENCES buildings(id),
  CONSTRAINT fk_assets_floor FOREIGN KEY (floor_id) REFERENCES floors(id) ON DELETE SET NULL,
  CONSTRAINT fk_assets_space FOREIGN KEY (space_id) REFERENCES spaces(id) ON DELETE SET NULL,
  CONSTRAINT fk_assets_amc FOREIGN KEY (amc_id) REFERENCES amc_contracts(id) ON DELETE SET NULL,
  CONSTRAINT ck_assets_status CHECK (status IN ('active','maintenance','pending','inactive'))
);

CREATE INDEX IF NOT EXISTS ix_assets_status ON assets (org_id, status);

CREATE INDEX IF NOT EXISTS ix_assets_warranty ON assets (warranty_until);

CREATE INDEX IF NOT EXISTS ix_assets_service ON assets (next_service_due);

CREATE INDEX IF NOT EXISTS ix_assets_building ON assets (building_id);

CREATE TABLE IF NOT EXISTS asset_purchases (
  id             CHAR(36)      NOT NULL,
  org_id         CHAR(36)      NOT NULL,
  asset_id       CHAR(36)      NOT NULL,
  vendor_id      CHAR(36)      NULL,
  amount         DECIMAL(12,2) NOT NULL DEFAULT 0,
  payment_status VARCHAR(12)   NOT NULL DEFAULT 'pending',
  paid_on        DATE          NULL,
  invoice_file_id CHAR(36)     NULL,
  created_at     TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by     CHAR(36)      NULL,
  archived_at    TIMESTAMP(6)   NULL,
  deleted_at     TIMESTAMP(6)   NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_purch_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_purch_asset FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE,
  CONSTRAINT fk_purch_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id) ON DELETE SET NULL,
  CONSTRAINT ck_purch_status CHECK (payment_status IN ('paid','pending'))
);

CREATE INDEX IF NOT EXISTS ix_purchases_asset ON asset_purchases (asset_id);

CREATE TABLE IF NOT EXISTS pm_schedules (
  id               CHAR(36)     NOT NULL,
  org_id           CHAR(36)     NOT NULL,
  asset_id         CHAR(36)     NOT NULL,
  title            VARCHAR(160) NOT NULL,
  frequency_unit   VARCHAR(10)  NOT NULL DEFAULT 'month',
  frequency_every  INT          NOT NULL DEFAULT 1,
  lead_days        INT          NOT NULL DEFAULT 7,
  next_due         DATE         NULL,
  default_assignee CHAR(36)     NULL,
  active           SMALLINT   NOT NULL DEFAULT 1,
  created_at       TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by       CHAR(36)     NULL,
  archived_at      TIMESTAMP(6)  NULL,
  deleted_at       TIMESTAMP(6)  NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_pm_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_pm_asset FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE,
  CONSTRAINT ck_pm_unit CHECK (frequency_unit IN ('day','week','month','year'))
);

CREATE INDEX IF NOT EXISTS ix_pm_next_due ON pm_schedules (next_due);

CREATE TABLE IF NOT EXISTS maintenance_tasks (
  id                  CHAR(36)      NOT NULL,
  org_id              CHAR(36)      NOT NULL,
  task_no             VARCHAR(24)   NOT NULL,
  asset_id            CHAR(36)      NULL,
  building_id         CHAR(36)      NOT NULL,
  location_text       VARCHAR(160)  NULL,
  maintenance_type    VARCHAR(30)   NOT NULL DEFAULT 'repair',
  priority            VARCHAR(10)   NOT NULL DEFAULT 'medium',
  status              VARCHAR(20)   NOT NULL DEFAULT 'scheduled',
  assigned_to         CHAR(36)      NULL,
  vendor_id           CHAR(36)      NULL,
  due_date            DATE          NULL,
  started_at          TIMESTAMP(6)   NULL,
  completed_at        TIMESTAMP(6)   NULL,
  estimated_cost      DECIMAL(12,2) NULL,
  actual_cost         DECIMAL(12,2) NULL,
  pm_schedule_id      CHAR(36)      NULL,
  tenant_request_id   CHAR(36)      NULL,
  approval_request_id CHAR(36)      NULL,
  sla_due_at          TIMESTAMP(6)   NULL,
  description         TEXT          NULL,
  created_at          TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by          CHAR(36)      NULL,
  archived_at         TIMESTAMP(6)   NULL,
  deleted_at          TIMESTAMP(6)   NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_tasks_no UNIQUE (org_id, task_no),
  CONSTRAINT fk_tasks_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_tasks_asset FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE SET NULL,
  CONSTRAINT fk_tasks_building FOREIGN KEY (building_id) REFERENCES buildings(id),
  CONSTRAINT fk_tasks_assignee FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_tasks_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id) ON DELETE SET NULL,
  CONSTRAINT fk_tasks_pm FOREIGN KEY (pm_schedule_id) REFERENCES pm_schedules(id) ON DELETE SET NULL,
  CONSTRAINT fk_tasks_approval FOREIGN KEY (approval_request_id) REFERENCES approval_requests(id) ON DELETE SET NULL,
  CONSTRAINT ck_tasks_type CHECK (maintenance_type IN ('preventive','repair','inspection','amc_service','cleaning')),
  CONSTRAINT ck_tasks_priority CHECK (priority IN ('low','medium','high','critical')),
  CONSTRAINT ck_tasks_status CHECK (status IN ('scheduled','in_progress','overdue','awaiting_approval','completed','under_amc','cancelled'))
);

CREATE INDEX IF NOT EXISTS ix_tasks_status ON maintenance_tasks (org_id, status, created_at);

CREATE INDEX IF NOT EXISTS ix_tasks_due ON maintenance_tasks (due_date);

CREATE INDEX IF NOT EXISTS ix_tasks_assignee ON maintenance_tasks (assigned_to);

CREATE TABLE IF NOT EXISTS maintenance_updates (
  id           CHAR(36)    NOT NULL,
  org_id       CHAR(36)    NOT NULL,
  task_id      CHAR(36)    NOT NULL,
  note         TEXT        NULL,
  file_id      CHAR(36)    NULL,
  status_after VARCHAR(20) NULL,
  by_user      CHAR(36)    NULL,
  created_at   TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_mupdates_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_mupdates_task FOREIGN KEY (task_id) REFERENCES maintenance_tasks(id) ON DELETE CASCADE,
  CONSTRAINT fk_mupdates_user FOREIGN KEY (by_user) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS ix_mupdates_task ON maintenance_updates (task_id);
