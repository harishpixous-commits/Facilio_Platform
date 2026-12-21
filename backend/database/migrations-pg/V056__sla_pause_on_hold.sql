CREATE TABLE IF NOT EXISTS maintenance_settings (
  org_id             CHAR(36)    NOT NULL,
  pause_sla_on_hold  SMALLINT  NOT NULL DEFAULT 1,
  updated_by         CHAR(36)    NULL,
  updated_at         TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (org_id),
  CONSTRAINT fk_mset_org FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE,
  CONSTRAINT fk_mset_user FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
);

ALTER TABLE maintenance_tasks
  ADD COLUMN on_hold_since TIMESTAMP(6) NULL,
  ADD COLUMN held_minutes  INT         NOT NULL DEFAULT 0,
  ADD CONSTRAINT ck_tasks_held CHECK (held_minutes >= 0);

UPDATE maintenance_tasks SET on_hold_since = (NOW() AT TIME ZONE 'UTC') WHERE status = 'on_hold' AND on_hold_since IS NULL;
