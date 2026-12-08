-- V056: pause the SLA clock while a work order is on hold (owner question 7,
-- default "on"). With the setting on, putting work on hold records when the pause
-- began; resuming moves the resolve-by time later by the time spent on hold and
-- adds it to held_minutes. Paused work is not counted as late on the SLA.
-- The setting is per organisation, in Settings › Maintenance setup.

CREATE TABLE IF NOT EXISTS maintenance_settings (
  org_id             CHAR(36)    NOT NULL,
  pause_sla_on_hold  TINYINT(1)  NOT NULL DEFAULT 1,
  updated_by         CHAR(36)    NULL,
  updated_at         DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (org_id),
  CONSTRAINT fk_mset_org FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE,
  CONSTRAINT fk_mset_user FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE maintenance_tasks
  ADD COLUMN on_hold_since DATETIME(6) NULL AFTER on_hold_reason,
  ADD COLUMN held_minutes  INT         NOT NULL DEFAULT 0 AFTER on_hold_since,
  ADD CONSTRAINT ck_tasks_held CHECK (held_minutes >= 0);

-- Work already on hold starts its pause now (when it went on hold is not recorded).
UPDATE maintenance_tasks SET on_hold_since = UTC_TIMESTAMP(6) WHERE status = 'on_hold' AND on_hold_since IS NULL;
