-- ============================================================================
-- Facilio | V017 - Assets: hierarchy, meters, documents, QR (Phase 1, milestone D)
--
-- assets: parent asset, criticality, team, photo, notes, retired status and an
--   unguessable qr_token for printed labels (public scan page).
-- asset_meters / asset_meter_readings: running hours, kWh, cycles, pressure...
-- pm_schedules: meter-triggered plans (every N units of a meter).
-- asset_documents: manuals, warranty cards, certificates, photos.
-- expiry_alerts: warranty and AMC alerts at 90 and 30 days, sent once (AST-06).
-- ============================================================================

ALTER TABLE assets
  ADD COLUMN parent_id     CHAR(36)      NULL AFTER id,
  ADD COLUMN criticality   VARCHAR(10)   NOT NULL DEFAULT 'medium' AFTER status,
  ADD COLUMN team_id       CHAR(36)      NULL AFTER assigned_team,
  ADD COLUMN photo_file_id CHAR(36)      NULL AFTER amc_id,
  ADD COLUMN notes         VARCHAR(2000) NULL AFTER photo_file_id,
  ADD COLUMN qr_token      CHAR(24)      NULL AFTER notes;

-- 96 random bits per label: a printed code cannot be guessed from another one.
UPDATE assets SET qr_token = LOWER(HEX(RANDOM_BYTES(12))) WHERE qr_token IS NULL;
ALTER TABLE assets MODIFY qr_token CHAR(24) NOT NULL;
CREATE UNIQUE INDEX uq_assets_qr ON assets (qr_token);
CREATE INDEX ix_assets_parent ON assets (org_id, parent_id);
ALTER TABLE assets ADD CONSTRAINT fk_assets_parent FOREIGN KEY (parent_id) REFERENCES assets(id) ON DELETE SET NULL;
ALTER TABLE assets ADD CONSTRAINT fk_assets_team FOREIGN KEY (team_id) REFERENCES maintenance_teams(id) ON DELETE SET NULL;

ALTER TABLE assets DROP CHECK ck_assets_status;
ALTER TABLE assets ADD CONSTRAINT ck_assets_status CHECK (status IN ('active','maintenance','pending','inactive','retired'));
ALTER TABLE assets ADD CONSTRAINT ck_assets_criticality CHECK (criticality IN ('low','medium','high','critical'));

CREATE TABLE IF NOT EXISTS asset_meters (
  id           CHAR(36)      NOT NULL,
  org_id       CHAR(36)      NOT NULL,
  asset_id     CHAR(36)      NOT NULL,
  name         VARCHAR(80)   NOT NULL,
  unit         VARCHAR(20)   NOT NULL,
  -- cumulative: only goes up (running hours, kWh); gauge: any value (pressure, temperature).
  reading_type VARCHAR(12)   NOT NULL DEFAULT 'cumulative',
  latest_value DECIMAL(14,2) NULL,
  latest_read_at DATETIME(6) NULL,
  active       TINYINT(1)    NOT NULL DEFAULT 1,
  created_at   DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at   DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  KEY ix_meters_asset (org_id, asset_id),
  CONSTRAINT fk_meters_asset FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE,
  CONSTRAINT ck_meters_type CHECK (reading_type IN ('cumulative','gauge'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS asset_meter_readings (
  id         CHAR(36)      NOT NULL,
  org_id     CHAR(36)      NOT NULL,
  meter_id   CHAR(36)      NOT NULL,
  value      DECIMAL(14,2) NOT NULL,
  read_at    DATETIME(6)   NOT NULL,
  source     VARCHAR(12)   NOT NULL DEFAULT 'manual',
  by_user    CHAR(36)      NULL,
  note       VARCHAR(400)  NULL,
  created_at DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  KEY ix_readings_meter (meter_id, read_at),
  CONSTRAINT fk_readings_meter FOREIGN KEY (meter_id) REFERENCES asset_meters(id) ON DELETE CASCADE,
  CONSTRAINT ck_readings_source CHECK (source IN ('manual','work_order','import','device','api'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Meter-triggered preventive plans: every meter_interval units (e.g. 500 running hours).
ALTER TABLE pm_schedules
  ADD COLUMN trigger_type   VARCHAR(10)   NOT NULL DEFAULT 'time' AFTER frequency_every,
  ADD COLUMN meter_id       CHAR(36)      NULL AFTER trigger_type,
  ADD COLUMN meter_interval DECIMAL(14,2) NULL AFTER meter_id,
  ADD COLUMN meter_next_at  DECIMAL(14,2) NULL AFTER meter_interval;
ALTER TABLE pm_schedules ADD CONSTRAINT ck_pm_trigger CHECK (trigger_type IN ('time','meter'));
ALTER TABLE pm_schedules ADD CONSTRAINT ck_pm_meter CHECK (trigger_type = 'time' OR (meter_id IS NOT NULL AND meter_interval > 0));
-- RESTRICT: a meter used by a plan is detached by the service before it is deleted.
ALTER TABLE pm_schedules ADD CONSTRAINT fk_pm_meter FOREIGN KEY (meter_id) REFERENCES asset_meters(id);

CREATE TABLE IF NOT EXISTS asset_documents (
  id         CHAR(36)     NOT NULL,
  org_id     CHAR(36)     NOT NULL,
  asset_id   CHAR(36)     NOT NULL,
  file_id    CHAR(36)     NOT NULL,
  kind       VARCHAR(20)  NOT NULL DEFAULT 'other',
  title      VARCHAR(160) NOT NULL,
  expires_on DATE         NULL,
  created_by CHAR(36)     NULL,
  created_at DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  KEY ix_asset_docs (org_id, asset_id),
  CONSTRAINT fk_asset_docs_asset FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE,
  CONSTRAINT fk_asset_docs_file FOREIGN KEY (file_id) REFERENCES files(id),
  CONSTRAINT ck_asset_docs_kind CHECK (kind IN ('manual','warranty','invoice','certificate','photo','drawing','other'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS expiry_alerts (
  id          CHAR(36)    NOT NULL,
  org_id      CHAR(36)    NOT NULL,
  entity_type VARCHAR(20) NOT NULL,
  entity_id   CHAR(36)    NOT NULL,
  days_before INT         NOT NULL,
  target_date DATE        NOT NULL,
  created_at  DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  -- target_date in the key: a renewed warranty or contract alerts again.
  UNIQUE KEY uq_expiry_alert (entity_type, entity_id, days_before, target_date),
  CONSTRAINT ck_expiry_entity CHECK (entity_type IN ('asset_warranty','amc','document'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO job_schedules (job_key, name, description, daily_at, interval_minutes) VALUES
  ('assets.expiry', 'Warranty and AMC alerts',
   'Tells asset managers 90 and 30 days before an asset warranty, an AMC contract or a certificate ends.', '03:00', NULL);

-- Assets keep their next service date in step with their preventive plans.
UPDATE assets a
JOIN (SELECT asset_id, MIN(next_due) AS next_due FROM pm_schedules
      WHERE active = 1 AND deleted_at IS NULL AND asset_id IS NOT NULL AND next_due IS NOT NULL GROUP BY asset_id) p
  ON p.asset_id = a.id
SET a.next_service_due = p.next_due;
