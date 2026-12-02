-- ============================================================================
-- Facilio | V001 - Platform, access and audit
-- Source: FAC-DB-04 (Database Design) sections 4.1 and 6.
-- Target: MySQL 8.0.16+ (CHECK constraints are enforced from 8.0.16).
-- Notes:
--   * Doc 04 describes PostgreSQL; CLAUDE.md fixes the build stack on MySQL 8.
--     Types are mapped: uuid -> char(36), jsonb -> json, text[] -> json,
--     timestamptz -> datetime(6) stored in UTC, boolean -> tinyint(1).
--   * permissions."key" is reserved in MySQL, so the column is perm_key.
--   * Every business table carries org_id and is scoped by it.
-- ============================================================================

CREATE TABLE IF NOT EXISTS organizations (
  id            CHAR(36)     NOT NULL,
  name          VARCHAR(160) NOT NULL,
  timezone      VARCHAR(40)  NOT NULL DEFAULT 'Asia/Kolkata',
  currency      CHAR(3)      NOT NULL DEFAULT 'INR',
  plan          VARCHAR(30)  NULL,
  status        VARCHAR(20)  NOT NULL DEFAULT 'active',
  created_at    DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at    DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  CONSTRAINT ck_org_status CHECK (status IN ('active','suspended'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS files (
  id            CHAR(36)     NOT NULL,
  org_id        CHAR(36)     NOT NULL,
  storage_key   VARCHAR(300) NOT NULL,
  filename      VARCHAR(200) NOT NULL,
  mime_type     VARCHAR(80)  NOT NULL,
  size_bytes    BIGINT       NOT NULL DEFAULT 0,
  checksum      VARCHAR(64)  NULL,
  virus_scan    VARCHAR(20)  NOT NULL DEFAULT 'pending',
  created_at    DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at    DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  created_by    CHAR(36)     NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_files_storage (org_id, storage_key),
  CONSTRAINT fk_files_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT ck_files_scan CHECK (virus_scan IN ('pending','clean','infected'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id             CHAR(36)     NOT NULL,
  org_id         CHAR(36)     NOT NULL,
  email          VARCHAR(160) NOT NULL,
  full_name      VARCHAR(120) NOT NULL,
  phone          VARCHAR(20)  NULL,
  password_hash  VARCHAR(255) NULL,
  title          VARCHAR(80)  NULL,
  status         VARCHAR(20)  NOT NULL DEFAULT 'invited',
  mfa_enabled    TINYINT(1)   NOT NULL DEFAULT 0,
  language       VARCHAR(10)  NOT NULL DEFAULT 'en',
  last_login_at  DATETIME(6)  NULL,
  failed_attempts INT         NOT NULL DEFAULT 0,
  locked_until   DATETIME(6)  NULL,
  avatar_file_id CHAR(36)     NULL,
  created_at     DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at     DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  created_by     CHAR(36)     NULL,
  archived_at    DATETIME(6)  NULL,
  deleted_at     DATETIME(6)  NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (org_id, email),
  KEY ix_users_status (org_id, status),
  CONSTRAINT fk_users_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_users_avatar FOREIGN KEY (avatar_file_id) REFERENCES files(id),
  CONSTRAINT ck_users_status CHECK (status IN ('invited','active','disabled'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS roles (
  id          CHAR(36)     NOT NULL,
  org_id      CHAR(36)     NOT NULL,
  name        VARCHAR(60)  NOT NULL,
  description VARCHAR(300) NULL,
  is_system   TINYINT(1)   NOT NULL DEFAULT 0,
  scope       VARCHAR(20)  NOT NULL DEFAULT 'organization',
  created_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  created_by  CHAR(36)     NULL,
  archived_at DATETIME(6)  NULL,
  deleted_at  DATETIME(6)  NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_roles_name (org_id, name),
  CONSTRAINT fk_roles_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT ck_roles_scope CHECK (scope IN ('organization','building'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS permissions (
  id         CHAR(36)    NOT NULL,
  org_id     CHAR(36)    NOT NULL,
  module     VARCHAR(40) NOT NULL,
  action     VARCHAR(20) NOT NULL,
  perm_key   VARCHAR(80) NOT NULL,
  label      VARCHAR(120) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_permissions_key (org_id, perm_key),
  KEY ix_permissions_module (module),
  CONSTRAINT fk_permissions_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT ck_permissions_action CHECK (action IN ('view','create','edit','delete','approve','export'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS role_permissions (
  id            CHAR(36)    NOT NULL,
  org_id        CHAR(36)    NOT NULL,
  role_id       CHAR(36)    NOT NULL,
  permission_id CHAR(36)    NOT NULL,
  scope_rule    VARCHAR(20) NOT NULL DEFAULT 'all',
  created_at    DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at    DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_role_permission (role_id, permission_id),
  CONSTRAINT fk_rp_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_rp_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  CONSTRAINT fk_rp_permission FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE,
  CONSTRAINT ck_rp_scope CHECK (scope_rule IN ('all','own','assigned'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS buildings (
  id                   CHAR(36)     NOT NULL,
  org_id               CHAR(36)     NOT NULL,
  code                 VARCHAR(20)  NOT NULL,
  name                 VARCHAR(160) NOT NULL,
  type                 VARCHAR(20)  NOT NULL DEFAULT 'commercial',
  status               VARCHAR(20)  NOT NULL DEFAULT 'active',
  address_line1        VARCHAR(200) NOT NULL,
  address_line2        VARCHAR(200) NULL,
  city                 VARCHAR(80)  NOT NULL,
  state                VARCHAR(80)  NOT NULL,
  country              VARCHAR(80)  NOT NULL DEFAULT 'India',
  pincode              VARCHAR(12)  NULL,
  phone                VARCHAR(20)  NULL,
  email                VARCHAR(160) NULL,
  registered_owner     VARCHAR(160) NULL,
  management_company   VARCHAR(160) NULL,
  building_manager_id  CHAR(36)     NULL,
  management_contact   VARCHAR(160) NULL,
  total_floors         INT          NULL,
  built_up_area_sqft   DECIMAL(12,2) NULL,
  saleable_area_sqft   DECIMAL(12,2) NULL,
  gps_lat              DECIMAL(9,6) NULL,
  gps_lng              DECIMAL(9,6) NULL,
  logo_file_id         CHAR(36)     NULL,
  favicon_file_id      CHAR(36)     NULL,
  created_at           DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at           DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  created_by           CHAR(36)     NULL,
  archived_at          DATETIME(6)  NULL,
  deleted_at           DATETIME(6)  NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_buildings_code (org_id, code),
  CONSTRAINT fk_buildings_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_buildings_manager FOREIGN KEY (building_manager_id) REFERENCES users(id),
  CONSTRAINT ck_buildings_type CHECK (type IN ('commercial','residential','mixed_use','industrial')),
  CONSTRAINT ck_buildings_status CHECK (status IN ('active','inactive','under_renovation'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS building_documents (
  id          CHAR(36)     NOT NULL,
  org_id      CHAR(36)     NOT NULL,
  building_id CHAR(36)     NOT NULL,
  doc_type    VARCHAR(40)  NOT NULL,
  title       VARCHAR(160) NOT NULL,
  file_id     CHAR(36)     NOT NULL,
  valid_from  DATE         NULL,
  valid_to    DATE         NULL,
  status      VARCHAR(20)  NOT NULL DEFAULT 'valid',
  created_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  created_by  CHAR(36)     NULL,
  archived_at DATETIME(6)  NULL,
  deleted_at  DATETIME(6)  NULL,
  PRIMARY KEY (id),
  KEY ix_bdoc_valid_to (valid_to),
  KEY ix_bdoc_building (building_id),
  CONSTRAINT fk_bdoc_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_bdoc_building FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE,
  CONSTRAINT fk_bdoc_file FOREIGN KEY (file_id) REFERENCES files(id),
  CONSTRAINT ck_bdoc_status CHECK (status IN ('valid','expiring','expired'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS building_contacts (
  id          CHAR(36)     NOT NULL,
  org_id      CHAR(36)     NOT NULL,
  building_id CHAR(36)     NOT NULL,
  role_label  VARCHAR(80)  NOT NULL,
  name        VARCHAR(120) NOT NULL,
  phone       VARCHAR(20)  NULL,
  email       VARCHAR(160) NULL,
  availability VARCHAR(80) NULL,
  created_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  created_by  CHAR(36)     NULL,
  archived_at DATETIME(6)  NULL,
  deleted_at  DATETIME(6)  NULL,
  PRIMARY KEY (id),
  KEY ix_bcontact_building (building_id),
  CONSTRAINT fk_bcontact_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_bcontact_building FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_building_roles (
  id          CHAR(36)    NOT NULL,
  org_id      CHAR(36)    NOT NULL,
  user_id     CHAR(36)    NOT NULL,
  building_id CHAR(36)    NULL,
  role_id     CHAR(36)    NOT NULL,
  created_at  DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at  DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_ubr (user_id, building_id, role_id),
  KEY ix_ubr_building (building_id),
  CONSTRAINT fk_ubr_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_ubr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ubr_building FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE,
  CONSTRAINT fk_ubr_role FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_invites (
  id          CHAR(36)     NOT NULL,
  org_id      CHAR(36)     NOT NULL,
  email       VARCHAR(160) NOT NULL,
  full_name   VARCHAR(120) NOT NULL,
  role_id     CHAR(36)     NOT NULL,
  building_id CHAR(36)     NULL,
  token_hash  VARCHAR(128) NOT NULL,
  status      VARCHAR(20)  NOT NULL DEFAULT 'pending',
  expires_at  DATETIME(6)  NOT NULL,
  accepted_at DATETIME(6)  NULL,
  invited_by  CHAR(36)     NULL,
  created_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_invites_token (org_id, token_hash),
  KEY ix_invites_email (org_id, email),
  CONSTRAINT fk_invites_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_invites_role FOREIGN KEY (role_id) REFERENCES roles(id),
  CONSTRAINT fk_invites_building FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS auth_sessions (
  id           CHAR(36)     NOT NULL,
  org_id       CHAR(36)     NOT NULL,
  user_id      CHAR(36)     NOT NULL,
  refresh_hash VARCHAR(128) NOT NULL,
  device       VARCHAR(120) NULL,
  ip           VARCHAR(64)  NULL,
  expires_at   DATETIME(6)  NOT NULL,
  revoked_at   DATETIME(6)  NULL,
  last_used_at DATETIME(6)  NULL,
  created_at   DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_sessions_refresh (org_id, refresh_hash),
  KEY ix_sessions_user (user_id),
  CONSTRAINT fk_sessions_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS qr_login_requests (
  id               CHAR(36)    NOT NULL,
  org_id           CHAR(36)    NOT NULL,
  code             VARCHAR(64) NOT NULL,
  status           VARCHAR(20) NOT NULL DEFAULT 'waiting',
  approved_user_id CHAR(36)    NULL,
  expires_at       DATETIME(6) NOT NULL,
  created_at       DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_qr_code (org_id, code),
  CONSTRAINT fk_qr_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT ck_qr_status CHECK (status IN ('waiting','approved','expired'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_resets (
  id         CHAR(36)     NOT NULL,
  org_id     CHAR(36)     NOT NULL,
  user_id    CHAR(36)     NOT NULL,
  token_hash VARCHAR(128) NOT NULL,
  expires_at DATETIME(6)  NOT NULL,
  used_at    DATETIME(6)  NULL,
  created_at DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_resets_token (org_id, token_hash),
  KEY ix_resets_user (user_id),
  CONSTRAINT fk_resets_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_resets_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id          CHAR(36)     NOT NULL,
  org_id      CHAR(36)     NOT NULL,
  user_id     CHAR(36)     NULL,
  module      VARCHAR(40)  NOT NULL,
  action      VARCHAR(30)  NOT NULL,
  entity_type VARCHAR(40)  NOT NULL,
  entity_id   CHAR(36)     NULL,
  summary     VARCHAR(400) NOT NULL,
  before_json JSON         NULL,
  after_json  JSON         NULL,
  ip          VARCHAR(64)  NULL,
  occurred_at DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  KEY ix_audit_module (module),
  KEY ix_audit_entity (entity_id),
  KEY ix_audit_occurred (occurred_at),
  KEY ix_audit_user (user_id),
  CONSTRAINT fk_audit_org FOREIGN KEY (org_id) REFERENCES organizations(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS approval_rules (
  id               CHAR(36)      NOT NULL,
  org_id           CHAR(36)      NOT NULL,
  rule_type        VARCHAR(40)   NOT NULL,
  threshold_value  DECIMAL(14,2) NOT NULL DEFAULT 0,
  approver_role_id CHAR(36)      NULL,
  enabled          TINYINT(1)    NOT NULL DEFAULT 0,
  building_id      CHAR(36)      NULL,
  created_at       DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at       DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  created_by       CHAR(36)      NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_approval_rule (org_id, rule_type, building_id),
  CONSTRAINT fk_ar_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_ar_role FOREIGN KEY (approver_role_id) REFERENCES roles(id),
  CONSTRAINT ck_ar_type CHECK (rule_type IN ('quotation_discount','maintenance_expense','refund','space_reallocation'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS approval_requests (
  id             CHAR(36)      NOT NULL,
  org_id         CHAR(36)      NOT NULL,
  rule_id        CHAR(36)      NULL,
  entity_type    VARCHAR(40)   NOT NULL,
  entity_id      CHAR(36)      NOT NULL,
  requested_by   CHAR(36)      NOT NULL,
  amount         DECIMAL(14,2) NULL,
  status         VARCHAR(20)   NOT NULL DEFAULT 'pending',
  decided_by     CHAR(36)      NULL,
  decided_at     DATETIME(6)   NULL,
  decision_note  VARCHAR(400)  NULL,
  created_at     DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at     DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  KEY ix_approval_status (org_id, status),
  KEY ix_approval_entity (entity_type, entity_id),
  CONSTRAINT fk_apr_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_apr_rule FOREIGN KEY (rule_id) REFERENCES approval_rules(id) ON DELETE SET NULL,
  CONSTRAINT ck_apr_status CHECK (status IN ('pending','approved','rejected','cancelled'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS record_archive (
  id          CHAR(36)    NOT NULL,
  org_id      CHAR(36)    NOT NULL,
  entity_type VARCHAR(40) NOT NULL,
  entity_id   CHAR(36)    NOT NULL,
  state       VARCHAR(10) NOT NULL,
  reason      VARCHAR(300) NULL,
  by_user     CHAR(36)    NOT NULL,
  at          DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  purge_after DATETIME(6) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_archive_entity (org_id, entity_type, entity_id),
  KEY ix_archive_state (state),
  CONSTRAINT fk_archive_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT ck_archive_state CHECK (state IN ('archived','deleted'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
