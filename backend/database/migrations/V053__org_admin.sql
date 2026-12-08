-- ============================================================================
-- Facilio | V053 - Organisation admin (milestone L): modules, numbering, branding
--
-- Modules: an Owner can switch a product module off for the organisation.
--   While it is off, its permissions count for nobody, so its menu entries,
--   routes and API endpoints disappear together (AuthRepository joins
--   module_permissions). Core areas (dashboard, buildings, spaces, companies,
--   reports, notifications, settings) cannot be switched off.
-- Numbering: the prefix, digits and yearly reset of each document number.
-- Branding: the name, contact details, logo and accent colour used on emails,
--   visitor passes and the console.
-- Claude uses V050-V069 while Codebuff uses V026-V049 (docs/CODEBUFF_PROMPT.md §0).
-- ============================================================================

-- Which permission modules each switchable product module covers.
CREATE TABLE IF NOT EXISTS module_permissions (
  module_key  VARCHAR(30) NOT NULL,
  perm_module VARCHAR(40) NOT NULL,
  PRIMARY KEY (module_key, perm_module),
  KEY ix_module_permissions_perm (perm_module)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO module_permissions (module_key, perm_module) VALUES
  ('crm', 'leads'), ('crm', 'lead_import'),
  ('sales', 'quotations'),
  ('billing', 'billing'), ('billing', 'payments'), ('billing', 'settings_billing'),
  ('maintenance', 'maintenance'), ('maintenance', 'settings_cmms'),
  ('assets', 'assets'),
  ('inventory', 'inventory'),
  ('parking', 'parking'),
  ('visitors', 'visitors'),
  ('bookings', 'bookings'),
  ('ai', 'ai');

CREATE TABLE IF NOT EXISTS org_modules (
  org_id     CHAR(36)    NOT NULL,
  module_key VARCHAR(30) NOT NULL,
  enabled    TINYINT(1)  NOT NULL DEFAULT 1,
  updated_by CHAR(36)    NULL,
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (org_id, module_key),
  KEY ix_org_modules_off (org_id, enabled),
  CONSTRAINT fk_org_modules_org FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Document numbers: doc_type is "table.column" as NumberingService uses it.
CREATE TABLE IF NOT EXISTS numbering_formats (
  org_id     CHAR(36)    NOT NULL,
  doc_type   VARCHAR(80) NOT NULL,
  prefix     VARCHAR(8)  NOT NULL,
  pad        TINYINT     NOT NULL DEFAULT 5,
  yearly     TINYINT(1)  NOT NULL DEFAULT 0,
  updated_by CHAR(36)    NULL,
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (org_id, doc_type),
  CONSTRAINT ck_numbering_pad CHECK (pad BETWEEN 3 AND 8),
  CONSTRAINT ck_numbering_prefix CHECK (REGEXP_LIKE(prefix, '^[A-Z][A-Z0-9]{0,7}$', 'c')),
  CONSTRAINT fk_numbering_org FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS org_branding (
  org_id        CHAR(36)     NOT NULL,
  display_name  VARCHAR(120) NULL,
  legal_name    VARCHAR(160) NULL,
  gstin         VARCHAR(15)  NULL,
  address       VARCHAR(400) NULL,
  support_email VARCHAR(190) NULL,
  support_phone VARCHAR(30)  NULL,
  website       VARCHAR(190) NULL,
  logo_file_id  CHAR(36)     NULL,
  accent_color  CHAR(7)      NOT NULL DEFAULT '#0e3aab',
  email_footer  VARCHAR(500) NULL,
  updated_by    CHAR(36)     NULL,
  updated_at    DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (org_id),
  CONSTRAINT ck_branding_color CHECK (REGEXP_LIKE(accent_color, '^#[0-9a-f]{6}$', 'c')),
  CONSTRAINT fk_branding_org FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Settings › Organisation: Owner changes it, Admin can look.
INSERT INTO permissions (id, org_id, module, action, perm_key, label)
SELECT UUID(), o.id, 'settings_org', k.action, k.perm_key, k.label
FROM organizations o
CROSS JOIN (
  SELECT 'view' AS action, 'settings_org.view' AS perm_key, 'Organisation - view' AS label
  UNION ALL SELECT 'edit', 'settings_org.edit', 'Organisation - change modules, numbering and branding'
) k
WHERE NOT EXISTS (SELECT 1 FROM permissions p WHERE p.org_id = o.id AND p.perm_key = k.perm_key);

INSERT INTO role_permissions (id, org_id, role_id, permission_id, scope_rule)
SELECT UUID(), r.org_id, r.id, p.id, 'all'
FROM roles r
JOIN (SELECT 'Owner' AS role_name, 'settings_org.view' AS perm_key
      UNION ALL SELECT 'Owner', 'settings_org.edit'
      UNION ALL SELECT 'Admin', 'settings_org.view') g ON g.role_name = r.name
JOIN permissions p ON p.org_id = r.org_id AND p.perm_key = g.perm_key
WHERE r.deleted_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM role_permissions x WHERE x.role_id = r.id AND x.permission_id = p.id);
