-- ============================================================================
-- Facilio | V014 - Public website content (Angular site + Site content editor)
--
-- The public pages, header navigation and site settings move out of static
-- HTML into MySQL. SiteSeeder fills these tables from backend/database/site
-- on first start; the console's Settings > Site content page edits them.
-- ============================================================================

CREATE TABLE IF NOT EXISTS site_pages (
  id                CHAR(36)      NOT NULL,
  path              VARCHAR(255)  NOT NULL,
  title             VARCHAR(300)  NOT NULL DEFAULT '',
  description       VARCHAR(1000) NOT NULL DEFAULT '',
  template          VARCHAR(20)   NOT NULL DEFAULT 'standard',
  show_announcement TINYINT(1)    NOT NULL DEFAULT 1,
  show_header       TINYINT(1)    NOT NULL DEFAULT 1,
  layout_class      VARCHAR(300)  NOT NULL DEFAULT '',
  head_json         JSON          NOT NULL,
  body_html         LONGTEXT      NOT NULL,
  status            VARCHAR(20)   NOT NULL DEFAULT 'published',
  seed_hash         CHAR(64)      NULL,
  version           INT           NOT NULL DEFAULT 1,
  created_at        DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at        DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  updated_by        CHAR(36)      NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_site_pages_path (path),
  KEY ix_site_pages_status (status),
  CONSTRAINT ck_site_pages_template CHECK (template IN ('standard','landing','article')),
  CONSTRAINT ck_site_pages_status CHECK (status IN ('published','draft','archived'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS site_settings (
  setting_key VARCHAR(60) NOT NULL,
  value_json  JSON        NOT NULL,
  seed_hash   CHAR(64)    NULL,
  updated_at  DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  updated_by  CHAR(36)    NULL,
  PRIMARY KEY (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS site_submissions (
  id              CHAR(36)      NOT NULL,
  kind            VARCHAR(30)   NOT NULL,
  form_id         VARCHAR(80)   NOT NULL DEFAULT '',
  page_path       VARCHAR(255)  NOT NULL DEFAULT '',
  first_name      VARCHAR(80)   NOT NULL DEFAULT '',
  last_name       VARCHAR(80)   NOT NULL DEFAULT '',
  email           VARCHAR(190)  NOT NULL,
  phone           VARCHAR(40)   NOT NULL DEFAULT '',
  company         VARCHAR(190)  NOT NULL DEFAULT '',
  source          VARCHAR(120)  NOT NULL DEFAULT '',
  message         VARCHAR(4000) NOT NULL DEFAULT '',
  fields_json     JSON          NULL,
  demo_request_id CHAR(36)      NULL,
  status          VARCHAR(20)   NOT NULL DEFAULT 'new',
  ip_hash         CHAR(64)      NOT NULL DEFAULT '',
  user_agent      VARCHAR(400)  NOT NULL DEFAULT '',
  created_at      DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  KEY ix_site_submissions_kind (kind, created_at),
  KEY ix_site_submissions_email (email),
  KEY ix_site_submissions_status (status, created_at),
  CONSTRAINT ck_site_submissions_status CHECK (status IN ('new','contacted','closed','spam'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Settings > Site content: Owner and Admin edit the website (module settings_site).
INSERT IGNORE INTO permissions (id, org_id, module, action, perm_key, label) VALUES
  ('401fdf3a-1079-54c5-ab9d-76d81c56bae4', '11111111-1111-4111-8111-111111111111', 'settings_site', 'view', 'settings_site.view', 'Settings: Website content - view'),
  ('1fdbb0c3-5817-5f33-bfc4-5be0b614d196', '11111111-1111-4111-8111-111111111111', 'settings_site', 'edit', 'settings_site.edit', 'Settings: Website content - edit'),
  ('332c2fa7-fe92-5965-addf-11b44d6d4ff4', '11111111-1111-4111-8111-111111111111', 'settings_site', 'export', 'settings_site.export', 'Settings: Website content - export');

INSERT IGNORE INTO role_permissions (id, org_id, role_id, permission_id, scope_rule) VALUES
  ('99d7bb77-9582-5307-9140-a13ae8dc2951', '11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-0000000003e8', '401fdf3a-1079-54c5-ab9d-76d81c56bae4', 'all'),
  ('6af6680c-1b37-56dd-a285-443532f593d5', '11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-0000000003e8', '1fdbb0c3-5817-5f33-bfc4-5be0b614d196', 'all'),
  ('4fbac4db-99de-52da-8b55-74a17131f0f0', '11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-0000000003e8', '332c2fa7-fe92-5965-addf-11b44d6d4ff4', 'all'),
  ('7524ed9f-1454-5906-b77b-34438694a377', '11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-0000000003e9', '401fdf3a-1079-54c5-ab9d-76d81c56bae4', 'all'),
  ('d24258d6-f4ab-5ae7-b5ef-1718ae85bd4b', '11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-0000000003e9', '1fdbb0c3-5817-5f33-bfc4-5be0b614d196', 'all'),
  ('0cd1fc9a-ab80-55e5-94e2-ef13dd7b41ee', '11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-0000000003e9', '332c2fa7-fe92-5965-addf-11b44d6d4ff4', 'all');
