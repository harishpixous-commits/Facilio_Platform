CREATE TABLE IF NOT EXISTS module_permissions (
  module_key  VARCHAR(30) NOT NULL,
  perm_module VARCHAR(40) NOT NULL,
  PRIMARY KEY (module_key, perm_module)
);

CREATE INDEX IF NOT EXISTS ix_module_permissions_perm ON module_permissions (perm_module);

INSERT INTO module_permissions (module_key, perm_module) VALUES
  ('crm', 'leads'), ('crm', 'lead_import'),
  ('sales', 'quotations'),
  ('billing', 'billing'), ('billing', 'payments'), ('billing', 'settings_billing'),
  ('maintenance', 'maintenance'), ('maintenance', 'settings_cmms'),
  ('assets', 'assets'),
  ('inventory', 'inventory'),
  ('parking', 'parking'),
  ('visitors', 'visitors'),
  ('bookings', 'bookings'),
  ('ai', 'ai')
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS org_modules (
  org_id     CHAR(36)    NOT NULL,
  module_key VARCHAR(30) NOT NULL,
  enabled    SMALLINT  NOT NULL DEFAULT 1,
  updated_by CHAR(36)    NULL,
  updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (org_id, module_key),
  CONSTRAINT fk_org_modules_org FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ix_org_modules_off ON org_modules (org_id, enabled);

CREATE TABLE IF NOT EXISTS numbering_formats (
  org_id     CHAR(36)    NOT NULL,
  doc_type   VARCHAR(80) NOT NULL,
  prefix     VARCHAR(8)  NOT NULL,
  pad        SMALLINTNOT NULL DEFAULT 5,
  yearly     SMALLINT  NOT NULL DEFAULT 0,
  updated_by CHAR(36)    NULL,
  updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (org_id, doc_type),
  CONSTRAINT ck_numbering_pad CHECK (pad BETWEEN 3 AND 8),
  CONSTRAINT ck_numbering_prefix CHECK (REGEXP_LIKE(prefix, '^[A-Z][A-Z0-9]{0,7}$', 'c')),
  CONSTRAINT fk_numbering_org FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE
);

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
  updated_at    TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (org_id),
  CONSTRAINT ck_branding_color CHECK (REGEXP_LIKE(accent_color, '^#[0-9a-f]{6}$', 'c')),
  CONSTRAINT fk_branding_org FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE
);

INSERT INTO permissions (id, org_id, module, action, perm_key, label)
SELECT gen_random_uuid()::text, o.id, 'settings_org', k.action, k.perm_key, k.label
FROM organizations o
CROSS JOIN (
  SELECT 'view' AS action, 'settings_org.view' AS perm_key, 'Organisation - view' AS label
  UNION ALL SELECT 'edit', 'settings_org.edit', 'Organisation - change modules, numbering and branding'
) k
WHERE NOT EXISTS (SELECT 1 FROM permissions p WHERE p.org_id = o.id AND p.perm_key = k.perm_key);

INSERT INTO role_permissions (id, org_id, role_id, permission_id, scope_rule)
SELECT gen_random_uuid()::text, r.org_id, r.id, p.id, 'all'
FROM roles r
JOIN (SELECT 'Owner' AS role_name, 'settings_org.view' AS perm_key
      UNION ALL SELECT 'Owner', 'settings_org.edit'
      UNION ALL SELECT 'Admin', 'settings_org.view') g ON g.role_name = r.name
JOIN permissions p ON p.org_id = r.org_id AND p.perm_key = g.perm_key
WHERE r.deleted_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM role_permissions x WHERE x.role_id = r.id AND x.permission_id = p.id);
