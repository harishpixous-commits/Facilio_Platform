-- ============================================================================
-- Facilio | V007 - Notifications, AI insights, queries and reports
-- Source: FAC-DB-04 section 4.7
-- ============================================================================

CREATE TABLE IF NOT EXISTS notifications (
  id          CHAR(36)     NOT NULL,
  org_id      CHAR(36)     NOT NULL,
  user_id     CHAR(36)     NOT NULL,
  category    VARCHAR(20)  NOT NULL,
  title       VARCHAR(160) NOT NULL,
  body        VARCHAR(400) NULL,
  entity_type VARCHAR(40)  NULL,
  entity_id   CHAR(36)     NULL,
  read_at     DATETIME(6)  NULL,
  created_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  KEY ix_notif_user (org_id, user_id, read_at),
  CONSTRAINT fk_notif_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT ck_notif_category CHECK (category IN ('payments','maintenance','leads','quotations','operations','documents','companies'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_preferences (
  id         CHAR(36)    NOT NULL,
  org_id     CHAR(36)    NOT NULL,
  user_id    CHAR(36)    NOT NULL,
  category   VARCHAR(20) NOT NULL,
  email      TINYINT(1)  NOT NULL DEFAULT 1,
  sms        TINYINT(1)  NOT NULL DEFAULT 0,
  push       TINYINT(1)  NOT NULL DEFAULT 1,
  in_app     TINYINT(1)  NOT NULL DEFAULT 1,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_notifpref_user_category (user_id, category),
  CONSTRAINT fk_npref_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_npref_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_settings (
  id         CHAR(36)    NOT NULL,
  org_id     CHAR(36)    NOT NULL,
  user_id    CHAR(36)    NOT NULL,
  digest     VARCHAR(10) NOT NULL DEFAULT 'realtime',
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_notifsettings_user (org_id, user_id),
  CONSTRAINT fk_nset_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_nset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT ck_nset_digest CHECK (digest IN ('realtime','daily','weekly'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_insights (
  id           CHAR(36)     NOT NULL,
  org_id       CHAR(36)     NOT NULL,
  module       VARCHAR(30)  NOT NULL,
  title        VARCHAR(160) NOT NULL,
  detail       VARCHAR(400) NOT NULL,
  action_link  VARCHAR(120) NULL,
  generated_at DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  expires_at   DATETIME(6)  NULL,
  PRIMARY KEY (id),
  KEY ix_insights_module (org_id, module),
  CONSTRAINT fk_insights_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT ck_insights_module CHECK (module IN ('dashboard','companies','maintenance','billing','leads'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_queries (
  id           CHAR(36)    NOT NULL,
  org_id       CHAR(36)    NOT NULL,
  user_id      CHAR(36)    NOT NULL,
  question     TEXT        NOT NULL,
  answer       TEXT        NULL,
  tools_used   JSON        NULL,
  created_task VARCHAR(40) NULL,
  asked_at     DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  KEY ix_aiqueries_user (org_id, user_id),
  CONSTRAINT fk_aiqueries_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_aiqueries_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS saved_reports (
  id           CHAR(36)     NOT NULL,
  org_id       CHAR(36)     NOT NULL,
  report_type  VARCHAR(20)  NOT NULL,
  name         VARCHAR(120) NOT NULL,
  filters_json JSON         NULL,
  owner_id     CHAR(36)     NOT NULL,
  created_at   DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at   DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  archived_at  DATETIME(6)  NULL,
  deleted_at   DATETIME(6)  NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_sreports_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_sreports_owner FOREIGN KEY (owner_id) REFERENCES users(id),
  CONSTRAINT ck_sreports_type CHECK (report_type IN ('rooms','companies','leads','payments','quotations','buildings'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS export_jobs (
  id           CHAR(36)    NOT NULL,
  org_id       CHAR(36)    NOT NULL,
  requested_by CHAR(36)    NOT NULL,
  report_type  VARCHAR(30) NOT NULL,
  format       VARCHAR(6)  NOT NULL DEFAULT 'csv',
  status       VARCHAR(12) NOT NULL DEFAULT 'queued',
  file_id      CHAR(36)    NULL,
  created_at   DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at   DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  KEY ix_exports_user (org_id, requested_by),
  CONSTRAINT fk_exports_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_exports_user FOREIGN KEY (requested_by) REFERENCES users(id),
  CONSTRAINT fk_exports_file FOREIGN KEY (file_id) REFERENCES files(id) ON DELETE SET NULL,
  CONSTRAINT ck_exports_format CHECK (format IN ('pdf','csv','xlsx')),
  CONSTRAINT ck_exports_status CHECK (status IN ('queued','done','failed'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
