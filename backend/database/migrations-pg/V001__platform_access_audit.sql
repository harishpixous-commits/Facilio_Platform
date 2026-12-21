CREATE TABLE IF NOT EXISTS organizations (
  id            CHAR(36)     NOT NULL,
  name          VARCHAR(160) NOT NULL,
  timezone      VARCHAR(40)  NOT NULL DEFAULT 'Asia/Kolkata',
  currency      CHAR(3)      NOT NULL DEFAULT 'INR',
  plan          VARCHAR(30)  NULL,
  status        VARCHAR(20)  NOT NULL DEFAULT 'active',
  created_at    TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT ck_org_status CHECK (status IN ('active','suspended'))
);

CREATE TABLE IF NOT EXISTS files (
  id            CHAR(36)     NOT NULL,
  org_id        CHAR(36)     NOT NULL,
  storage_key   VARCHAR(300) NOT NULL,
  filename      VARCHAR(200) NOT NULL,
  mime_type     VARCHAR(80)  NOT NULL,
  size_bytes    BIGINT       NOT NULL DEFAULT 0,
  checksum      VARCHAR(64)  NULL,
  virus_scan    VARCHAR(20)  NOT NULL DEFAULT 'pending',
  created_at    TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by    CHAR(36)     NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_files_storage UNIQUE (org_id, storage_key),
  CONSTRAINT fk_files_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT ck_files_scan CHECK (virus_scan IN ('pending','clean','infected'))
);

CREATE TABLE IF NOT EXISTS users (
  id             CHAR(36)     NOT NULL,
  org_id         CHAR(36)     NOT NULL,
  email          VARCHAR(160) NOT NULL,
  full_name      VARCHAR(120) NOT NULL,
  phone          VARCHAR(20)  NULL,
  password_hash  VARCHAR(255) NULL,
  title          VARCHAR(80)  NULL,
  status         VARCHAR(20)  NOT NULL DEFAULT 'invited',
  mfa_enabled    SMALLINT   NOT NULL DEFAULT 0,
  language       VARCHAR(10)  NOT NULL DEFAULT 'en',
  last_login_at  TIMESTAMP(6)  NULL,
  failed_attempts INT         NOT NULL DEFAULT 0,
  locked_until   TIMESTAMP(6)  NULL,
  avatar_file_id CHAR(36)     NULL,
  created_at     TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by     CHAR(36)     NULL,
  archived_at    TIMESTAMP(6)  NULL,
  deleted_at     TIMESTAMP(6)  NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_users_email UNIQUE (org_id, email),
  CONSTRAINT fk_users_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_users_avatar FOREIGN KEY (avatar_file_id) REFERENCES files(id),
  CONSTRAINT ck_users_status CHECK (status IN ('invited','active','disabled'))
);

CREATE INDEX IF NOT EXISTS ix_users_status ON users (org_id, status);

CREATE TABLE IF NOT EXISTS roles (
  id          CHAR(36)     NOT NULL,
  org_id      CHAR(36)     NOT NULL,
  name        VARCHAR(60)  NOT NULL,
  description VARCHAR(300) NULL,
  is_system   SMALLINT   NOT NULL DEFAULT 0,
  scope       VARCHAR(20)  NOT NULL DEFAULT 'organization',
  created_at  TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by  CHAR(36)     NULL,
  archived_at TIMESTAMP(6)  NULL,
  deleted_at  TIMESTAMP(6)  NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_roles_name UNIQUE (org_id, name),
  CONSTRAINT fk_roles_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT ck_roles_scope CHECK (scope IN ('organization','building'))
);

CREATE TABLE IF NOT EXISTS permissions (
  id         CHAR(36)    NOT NULL,
  org_id     CHAR(36)    NOT NULL,
  module     VARCHAR(40) NOT NULL,
  action     VARCHAR(20) NOT NULL,
  perm_key   VARCHAR(80) NOT NULL,
  label      VARCHAR(120) NULL,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT uq_permissions_key UNIQUE (org_id, perm_key),
  CONSTRAINT fk_permissions_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT ck_permissions_action CHECK (action IN ('view','create','edit','delete','approve','export'))
);

CREATE INDEX IF NOT EXISTS ix_permissions_module ON permissions (module);

CREATE TABLE IF NOT EXISTS role_permissions (
  id            CHAR(36)    NOT NULL,
  org_id        CHAR(36)    NOT NULL,
  role_id       CHAR(36)    NOT NULL,
  permission_id CHAR(36)    NOT NULL,
  scope_rule    VARCHAR(20) NOT NULL DEFAULT 'all',
  created_at    TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT uq_role_permission UNIQUE (role_id, permission_id),
  CONSTRAINT fk_rp_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_rp_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  CONSTRAINT fk_rp_permission FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE,
  CONSTRAINT ck_rp_scope CHECK (scope_rule IN ('all','own','assigned'))
);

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
  created_at           TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by           CHAR(36)     NULL,
  archived_at          TIMESTAMP(6)  NULL,
  deleted_at           TIMESTAMP(6)  NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_buildings_code UNIQUE (org_id, code),
  CONSTRAINT fk_buildings_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_buildings_manager FOREIGN KEY (building_manager_id) REFERENCES users(id),
  CONSTRAINT ck_buildings_type CHECK (type IN ('commercial','residential','mixed_use','industrial')),
  CONSTRAINT ck_buildings_status CHECK (status IN ('active','inactive','under_renovation'))
);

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
  created_at  TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by  CHAR(36)     NULL,
  archived_at TIMESTAMP(6)  NULL,
  deleted_at  TIMESTAMP(6)  NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_bdoc_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_bdoc_building FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE,
  CONSTRAINT fk_bdoc_file FOREIGN KEY (file_id) REFERENCES files(id),
  CONSTRAINT ck_bdoc_status CHECK (status IN ('valid','expiring','expired'))
);

CREATE INDEX IF NOT EXISTS ix_bdoc_valid_to ON building_documents (valid_to);

CREATE INDEX IF NOT EXISTS ix_bdoc_building ON building_documents (building_id);

CREATE TABLE IF NOT EXISTS building_contacts (
  id          CHAR(36)     NOT NULL,
  org_id      CHAR(36)     NOT NULL,
  building_id CHAR(36)     NOT NULL,
  role_label  VARCHAR(80)  NOT NULL,
  name        VARCHAR(120) NOT NULL,
  phone       VARCHAR(20)  NULL,
  email       VARCHAR(160) NULL,
  availability VARCHAR(80) NULL,
  created_at  TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by  CHAR(36)     NULL,
  archived_at TIMESTAMP(6)  NULL,
  deleted_at  TIMESTAMP(6)  NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_bcontact_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_bcontact_building FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ix_bcontact_building ON building_contacts (building_id);

CREATE TABLE IF NOT EXISTS user_building_roles (
  id          CHAR(36)    NOT NULL,
  org_id      CHAR(36)    NOT NULL,
  user_id     CHAR(36)    NOT NULL,
  building_id CHAR(36)    NULL,
  role_id     CHAR(36)    NOT NULL,
  created_at  TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT uq_ubr UNIQUE (user_id, building_id, role_id),
  CONSTRAINT fk_ubr_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_ubr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ubr_building FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE,
  CONSTRAINT fk_ubr_role FOREIGN KEY (role_id) REFERENCES roles(id)
);

CREATE INDEX IF NOT EXISTS ix_ubr_building ON user_building_roles (building_id);

CREATE TABLE IF NOT EXISTS user_invites (
  id          CHAR(36)     NOT NULL,
  org_id      CHAR(36)     NOT NULL,
  email       VARCHAR(160) NOT NULL,
  full_name   VARCHAR(120) NOT NULL,
  role_id     CHAR(36)     NOT NULL,
  building_id CHAR(36)     NULL,
  token_hash  VARCHAR(128) NOT NULL,
  status      VARCHAR(20)  NOT NULL DEFAULT 'pending',
  expires_at  TIMESTAMP(6)  NOT NULL,
  accepted_at TIMESTAMP(6)  NULL,
  invited_by  CHAR(36)     NULL,
  created_at  TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT uq_invites_token UNIQUE (org_id, token_hash),
  CONSTRAINT fk_invites_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_invites_role FOREIGN KEY (role_id) REFERENCES roles(id),
  CONSTRAINT fk_invites_building FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS ix_invites_email ON user_invites (org_id, email);

CREATE TABLE IF NOT EXISTS auth_sessions (
  id           CHAR(36)     NOT NULL,
  org_id       CHAR(36)     NOT NULL,
  user_id      CHAR(36)     NOT NULL,
  refresh_hash VARCHAR(128) NOT NULL,
  device       VARCHAR(120) NULL,
  ip           VARCHAR(64)  NULL,
  expires_at   TIMESTAMP(6)  NOT NULL,
  revoked_at   TIMESTAMP(6)  NULL,
  last_used_at TIMESTAMP(6)  NULL,
  created_at   TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT uq_sessions_refresh UNIQUE (org_id, refresh_hash),
  CONSTRAINT fk_sessions_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ix_sessions_user ON auth_sessions (user_id);

CREATE TABLE IF NOT EXISTS qr_login_requests (
  id               CHAR(36)    NOT NULL,
  org_id           CHAR(36)    NOT NULL,
  code             VARCHAR(64) NOT NULL,
  status           VARCHAR(20) NOT NULL DEFAULT 'waiting',
  approved_user_id CHAR(36)    NULL,
  expires_at       TIMESTAMP(6) NOT NULL,
  created_at       TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT uq_qr_code UNIQUE (org_id, code),
  CONSTRAINT fk_qr_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT ck_qr_status CHECK (status IN ('waiting','approved','expired'))
);

CREATE TABLE IF NOT EXISTS password_resets (
  id         CHAR(36)     NOT NULL,
  org_id     CHAR(36)     NOT NULL,
  user_id    CHAR(36)     NOT NULL,
  token_hash VARCHAR(128) NOT NULL,
  expires_at TIMESTAMP(6)  NOT NULL,
  used_at    TIMESTAMP(6)  NULL,
  created_at TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT uq_resets_token UNIQUE (org_id, token_hash),
  CONSTRAINT fk_resets_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_resets_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ix_resets_user ON password_resets (user_id);

CREATE TABLE IF NOT EXISTS audit_logs (
  id          CHAR(36)     NOT NULL,
  org_id      CHAR(36)     NOT NULL,
  user_id     CHAR(36)     NULL,
  module      VARCHAR(40)  NOT NULL,
  action      VARCHAR(30)  NOT NULL,
  entity_type VARCHAR(40)  NOT NULL,
  entity_id   CHAR(36)     NULL,
  summary     VARCHAR(400) NOT NULL,
  before_json JSONB         NULL,
  after_json  JSONB         NULL,
  ip          VARCHAR(64)  NULL,
  occurred_at TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_audit_org FOREIGN KEY (org_id) REFERENCES organizations(id)
);

CREATE INDEX IF NOT EXISTS ix_audit_module ON audit_logs (module);

CREATE INDEX IF NOT EXISTS ix_audit_entity ON audit_logs (entity_id);

CREATE INDEX IF NOT EXISTS ix_audit_occurred ON audit_logs (occurred_at);

CREATE INDEX IF NOT EXISTS ix_audit_user ON audit_logs (user_id);

CREATE TABLE IF NOT EXISTS approval_rules (
  id               CHAR(36)      NOT NULL,
  org_id           CHAR(36)      NOT NULL,
  rule_type        VARCHAR(40)   NOT NULL,
  threshold_value  DECIMAL(14,2) NOT NULL DEFAULT 0,
  approver_role_id CHAR(36)      NULL,
  enabled          SMALLINT    NOT NULL DEFAULT 0,
  building_id      CHAR(36)      NULL,
  created_at       TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by       CHAR(36)      NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_approval_rule UNIQUE (org_id, rule_type, building_id),
  CONSTRAINT fk_ar_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_ar_role FOREIGN KEY (approver_role_id) REFERENCES roles(id),
  CONSTRAINT ck_ar_type CHECK (rule_type IN ('quotation_discount','maintenance_expense','refund','space_reallocation'))
);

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
  decided_at     TIMESTAMP(6)   NULL,
  decision_note  VARCHAR(400)  NULL,
  created_at     TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_apr_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_apr_rule FOREIGN KEY (rule_id) REFERENCES approval_rules(id) ON DELETE SET NULL,
  CONSTRAINT ck_apr_status CHECK (status IN ('pending','approved','rejected','cancelled'))
);

CREATE INDEX IF NOT EXISTS ix_approval_status ON approval_requests (org_id, status);

CREATE INDEX IF NOT EXISTS ix_approval_entity ON approval_requests (entity_type, entity_id);

CREATE TABLE IF NOT EXISTS record_archive (
  id          CHAR(36)    NOT NULL,
  org_id      CHAR(36)    NOT NULL,
  entity_type VARCHAR(40) NOT NULL,
  entity_id   CHAR(36)    NOT NULL,
  state       VARCHAR(10) NOT NULL,
  reason      VARCHAR(300) NULL,
  by_user     CHAR(36)    NOT NULL,
  at          TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  purge_after TIMESTAMP(6) NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_archive_entity UNIQUE (org_id, entity_type, entity_id),
  CONSTRAINT fk_archive_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT ck_archive_state CHECK (state IN ('archived','deleted'))
);

CREATE INDEX IF NOT EXISTS ix_archive_state ON record_archive (state);
