-- ============================================================================
-- Facilio | V011 - Public demo booking, one-time access, orders and gateway
-- ============================================================================

CREATE TABLE IF NOT EXISTS demo_accounts (
  id CHAR(36) NOT NULL,
  email VARCHAR(190) NOT NULL,
  full_name VARCHAR(160) NOT NULL,
  password VARCHAR(80) NOT NULL,
  role VARCHAR(80) NOT NULL,
  product VARCHAR(120) NOT NULL,
  summary VARCHAR(255) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY ux_demo_accounts_email (email)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

INSERT IGNORE INTO demo_accounts (id, email, full_name, password, role, product, summary) VALUES
  ('2c4f3d6e-1111-4a01-9a01-000000000001', 'demo.owner@facilio.dev', 'Aarav Menon', 'Owner@2026', 'Owner', 'Full platform', 'Everything, including billing, roles and organisation settings.'),
  ('2c4f3d6e-1111-4a01-9a01-000000000002', 'demo.fm@facilio.dev', 'Diya Sharma', 'Facility@2026', 'Facility Manager', 'AI Maintenance Insights', 'Buildings, spaces, parking, assets and maintenance workflows.'),
  ('2c4f3d6e-1111-4a01-9a01-000000000003', 'demo.accountant@facilio.dev', 'Rohan Iyer', 'Ledger@2026', 'Accountant', 'Quotation Copilot', 'Quotations, billing, payments and the double-entry ledger.'),
  ('2c4f3d6e-1111-4a01-9a01-000000000004', 'demo.tech@facilio.dev', 'Meera Krishnan', 'Fixit@2026', 'Technician', 'AI Dispatch Agent', 'Only the assigned work orders, checklists and approvals.'),
  ('2c4f3d6e-1111-4a01-9a01-000000000005', 'demo.viewer@facilio.dev', 'Kabir Nair', 'Viewer@2026', 'Viewer', 'AI Reporting Copilot', 'Read-only dashboards, reports and portfolio insights.');

CREATE TABLE IF NOT EXISTS demo_requests (
  id CHAR(36) NOT NULL,
  org_id CHAR(36) NOT NULL,
  first_name VARCHAR(80) NOT NULL,
  last_name VARCHAR(80) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(40) NOT NULL DEFAULT '',
  company VARCHAR(190) NOT NULL,
  source VARCHAR(80) NOT NULL DEFAULT '',
  interest VARCHAR(120) NOT NULL DEFAULT 'Full platform',
  note VARCHAR(1000) NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  account_email VARCHAR(190) NULL,
  scheduled_at DATETIME(6) NULL,
  access_code_hash CHAR(64) NULL,
  access_expires_at DATETIME(6) NULL,
  access_used_at DATETIME(6) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  KEY ix_demo_requests_org_status (org_id, status),
  KEY ix_demo_requests_email (email),
  KEY ix_demo_requests_code (access_code_hash)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE IF NOT EXISTS demo_orders (
  id CHAR(36) NOT NULL,
  org_id CHAR(36) NOT NULL,
  item_id VARCHAR(80) NOT NULL,
  item_name VARCHAR(160) NOT NULL,
  unit VARCHAR(100) NOT NULL DEFAULT 'per workspace / month',
  seats INT NOT NULL DEFAULT 1,
  unit_price DECIMAL(12, 2) NOT NULL DEFAULT 0,
  total DECIMAL(12, 2) NOT NULL DEFAULT 0,
  contact_name VARCHAR(160) NOT NULL,
  email VARCHAR(190) NOT NULL,
  company VARCHAR(190) NOT NULL,
  payment_provider VARCHAR(30) NOT NULL DEFAULT 'test',
  payment_ref VARCHAR(190) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  paid_at DATETIME(6) NULL,
  PRIMARY KEY (id),
  KEY ix_demo_orders_org_status (org_id, status),
  KEY ix_demo_orders_email (email)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE IF NOT EXISTS demo_payment_settings (
  org_id CHAR(36) NOT NULL,
  provider VARCHAR(30) NOT NULL DEFAULT 'test',
  key_id VARCHAR(190) NOT NULL DEFAULT '',
  key_secret VARCHAR(255) NOT NULL DEFAULT '',
  payment_link VARCHAR(500) NOT NULL DEFAULT '',
  currency VARCHAR(3) NOT NULL DEFAULT 'INR',
  demo_minutes INT NOT NULL DEFAULT 20,
  business_name VARCHAR(160) NOT NULL DEFAULT 'Facilio by PIXOUS',
  support_email VARCHAR(190) NOT NULL DEFAULT 'sales@facilio.dev',
  notes VARCHAR(2000) NOT NULL DEFAULT '',
  prices JSON NULL,
  updated_at DATETIME(6) NULL,
  PRIMARY KEY (org_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

INSERT IGNORE INTO demo_payment_settings
  (org_id, provider, key_id, key_secret, payment_link, currency, demo_minutes, business_name,
   support_email, notes, prices, updated_at)
VALUES
  ('11111111-1111-4111-8111-111111111111', 'test', '', '', '', 'INR', 20, 'Facilio by PIXOUS',
   'sales@facilio.dev',
   'Demo access opens the assigned account for a limited time. A paid order keeps the workspace active.',
   '{"lead-scoring":18000,"dispatch":22000,"quotation-copilot":16000,"maintenance-insights":24000,"reporting-copilot":14000,"plan-starter":25000,"plan-growth":65000,"plan-enterprise":150000}',
   NULL);
