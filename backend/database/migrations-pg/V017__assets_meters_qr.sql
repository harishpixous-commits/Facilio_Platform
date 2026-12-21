ALTER TABLE assets
  ADD COLUMN parent_id     CHAR(36)      NULL,
  ADD COLUMN criticality   VARCHAR(10)   NOT NULL DEFAULT 'medium',
  ADD COLUMN team_id       CHAR(36)      NULL,
  ADD COLUMN photo_file_id CHAR(36)      NULL,
  ADD COLUMN notes         VARCHAR(2000) NULL,
  ADD COLUMN qr_token      CHAR(24)      NULL;

UPDATE assets SET qr_token = LOWER(HEX(RANDOM_BYTES(12))) WHERE qr_token IS NULL;

ALTER TABLE assets
  ALTER COLUMN qr_token TYPE CHAR(24),
  ALTER COLUMN qr_token SET NOT NULL;

CREATE UNIQUE INDEX uq_assets_qr ON assets (qr_token);

CREATE INDEX ix_assets_parent ON assets (org_id, parent_id);

ALTER TABLE assets
  ADD CONSTRAINT fk_assets_parent FOREIGN KEY (parent_id) REFERENCES assets(id) ON DELETE SET NULL;

ALTER TABLE assets
  ADD CONSTRAINT fk_assets_team FOREIGN KEY (team_id) REFERENCES maintenance_teams(id) ON DELETE SET NULL;

ALTER TABLE assets
  DROP CONSTRAINT ck_assets_status;

ALTER TABLE assets
  ADD CONSTRAINT ck_assets_status CHECK (status IN ('active','maintenance','pending','inactive','retired'));

ALTER TABLE assets
  ADD CONSTRAINT ck_assets_criticality CHECK (criticality IN ('low','medium','high','critical'));

CREATE TABLE IF NOT EXISTS asset_meters (
  id           CHAR(36)      NOT NULL,
  org_id       CHAR(36)      NOT NULL,
  asset_id     CHAR(36)      NOT NULL,
  name         VARCHAR(80)   NOT NULL,
  unit         VARCHAR(20)   NOT NULL,
  reading_type VARCHAR(12)   NOT NULL DEFAULT 'cumulative',
  latest_value DECIMAL(14,2) NULL,
  latest_read_at TIMESTAMP(6) NULL,
  active       SMALLINT    NOT NULL DEFAULT 1,
  created_at   TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_meters_asset FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE,
  CONSTRAINT ck_meters_type CHECK (reading_type IN ('cumulative','gauge'))
);

CREATE INDEX IF NOT EXISTS ix_meters_asset ON asset_meters (org_id, asset_id);

CREATE TABLE IF NOT EXISTS asset_meter_readings (
  id         CHAR(36)      NOT NULL,
  org_id     CHAR(36)      NOT NULL,
  meter_id   CHAR(36)      NOT NULL,
  value      DECIMAL(14,2) NOT NULL,
  read_at    TIMESTAMP(6)   NOT NULL,
  source     VARCHAR(12)   NOT NULL DEFAULT 'manual',
  by_user    CHAR(36)      NULL,
  note       VARCHAR(400)  NULL,
  created_at TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_readings_meter FOREIGN KEY (meter_id) REFERENCES asset_meters(id) ON DELETE CASCADE,
  CONSTRAINT ck_readings_source CHECK (source IN ('manual','work_order','import','device','api'))
);

CREATE INDEX IF NOT EXISTS ix_readings_meter ON asset_meter_readings (meter_id, read_at);

ALTER TABLE pm_schedules
  ADD COLUMN trigger_type   VARCHAR(10)   NOT NULL DEFAULT 'time',
  ADD COLUMN meter_id       CHAR(36)      NULL,
  ADD COLUMN meter_interval DECIMAL(14,2) NULL,
  ADD COLUMN meter_next_at  DECIMAL(14,2) NULL;

ALTER TABLE pm_schedules
  ADD CONSTRAINT ck_pm_trigger CHECK (trigger_type IN ('time','meter'));

ALTER TABLE pm_schedules
  ADD CONSTRAINT ck_pm_meter CHECK (trigger_type = 'time' OR (meter_id IS NOT NULL AND meter_interval > 0));

ALTER TABLE pm_schedules
  ADD CONSTRAINT fk_pm_meter FOREIGN KEY (meter_id) REFERENCES asset_meters(id);

CREATE TABLE IF NOT EXISTS asset_documents (
  id         CHAR(36)     NOT NULL,
  org_id     CHAR(36)     NOT NULL,
  asset_id   CHAR(36)     NOT NULL,
  file_id    CHAR(36)     NOT NULL,
  kind       VARCHAR(20)  NOT NULL DEFAULT 'other',
  title      VARCHAR(160) NOT NULL,
  expires_on DATE         NULL,
  created_by CHAR(36)     NULL,
  created_at TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_asset_docs_asset FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE,
  CONSTRAINT fk_asset_docs_file FOREIGN KEY (file_id) REFERENCES files(id),
  CONSTRAINT ck_asset_docs_kind CHECK (kind IN ('manual','warranty','invoice','certificate','photo','drawing','other'))
);

CREATE INDEX IF NOT EXISTS ix_asset_docs ON asset_documents (org_id, asset_id);

CREATE TABLE IF NOT EXISTS expiry_alerts (
  id          CHAR(36)    NOT NULL,
  org_id      CHAR(36)    NOT NULL,
  entity_type VARCHAR(20) NOT NULL,
  entity_id   CHAR(36)    NOT NULL,
  days_before INT         NOT NULL,
  target_date DATE        NOT NULL,
  created_at  TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT uq_expiry_alert UNIQUE (entity_type, entity_id, days_before, target_date),
  CONSTRAINT ck_expiry_entity CHECK (entity_type IN ('asset_warranty','amc','document'))
);

INSERT INTO job_schedules (job_key, name, description, daily_at, interval_minutes) VALUES
  ('assets.expiry', 'Warranty and AMC alerts',
   'Tells asset managers 90 and 30 days before an asset warranty, an AMC contract or a certificate ends.', '03:00', NULL)
ON CONFLICT DO NOTHING;

UPDATE assets a
JOIN (SELECT asset_id, MIN(next_due) AS next_due FROM pm_schedules
      WHERE active = 1 AND deleted_at IS NULL AND asset_id IS NOT NULL AND next_due IS NOT NULL GROUP BY asset_id) p
  ON p.asset_id = a.id
SET a.next_service_due = p.next_due;
