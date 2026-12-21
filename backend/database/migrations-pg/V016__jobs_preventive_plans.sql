CREATE TABLE IF NOT EXISTS job_schedules (
  job_key          VARCHAR(60)  NOT NULL,
  name             VARCHAR(120) NOT NULL,
  description      VARCHAR(400) NULL,
  enabled          SMALLINT   NOT NULL DEFAULT 1,
  daily_at         CHAR(5)      NULL,
  interval_minutes INT          NULL,
  next_run_at      TIMESTAMP(6)  NULL,
  last_run_at      TIMESTAMP(6)  NULL,
  last_status      VARCHAR(20)  NULL,
  run_requested    SMALLINT   NOT NULL DEFAULT 0,
  locked_by        VARCHAR(120) NULL,
  locked_until     TIMESTAMP(6)  NULL,
  updated_at       TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (job_key),
  CONSTRAINT ck_job_when CHECK (daily_at IS NOT NULL OR interval_minutes IS NOT NULL),
  CONSTRAINT ck_job_daily CHECK (daily_at IS NULL OR daily_at REGEXP '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  CONSTRAINT ck_job_interval CHECK (interval_minutes IS NULL OR interval_minutes BETWEEN 1 AND 10080)
);

CREATE TABLE IF NOT EXISTS job_runs (
  id           CHAR(36)      NOT NULL,
  job_key      VARCHAR(60)   NOT NULL,
  trigger_type VARCHAR(10)   NOT NULL DEFAULT 'schedule',
  started_at   TIMESTAMP(6)   NOT NULL,
  finished_at  TIMESTAMP(6)   NULL,
  status       VARCHAR(20)   NOT NULL DEFAULT 'running',
  items        INT           NOT NULL DEFAULT 0,
  message      VARCHAR(2000) NULL,
  host         VARCHAR(120)  NULL,
  PRIMARY KEY (id),
  CONSTRAINT ck_job_runs_status CHECK (status IN ('running','succeeded','failed')),
  CONSTRAINT ck_job_runs_trigger CHECK (trigger_type IN ('schedule','manual'))
);

CREATE INDEX IF NOT EXISTS ix_job_runs_key ON job_runs (job_key, started_at);

INSERT INTO job_schedules (job_key, name, description, daily_at, interval_minutes) VALUES
  ('maintenance.overdue', 'Overdue work orders',
   'Marks open, scheduled and assigned work orders past their due date as overdue and tells the assignee.', '01:00', NULL),
  ('maintenance.pm', 'Preventive maintenance generator',
   'Creates work orders from preventive plans a set number of days before each due date.', '02:00', NULL),
  ('maintenance.sla', 'SLA watch',
   'Alerts the assignee when a work order is close to its SLA target and escalates to managers when it is missed.', NULL, 15)
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS work_order_sla_events (
  id         CHAR(36)    NOT NULL,
  org_id     CHAR(36)    NOT NULL,
  task_id    CHAR(36)    NOT NULL,
  kind       VARCHAR(30) NOT NULL,
  target_at  TIMESTAMP(6) NOT NULL,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT uq_sla_event UNIQUE (task_id, kind, target_at),
  CONSTRAINT ck_sla_event_kind CHECK (kind IN ('response_at_risk','response_breached','resolution_at_risk','resolution_breached'))
);

ALTER TABLE pm_schedules
  DROP CONSTRAINT fk_pm_asset;

ALTER TABLE pm_schedules
  ALTER COLUMN asset_id TYPE CHAR(36),
  ALTER COLUMN asset_id DROP NOT NULL;

ALTER TABLE pm_schedules
  ADD CONSTRAINT fk_pm_asset FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE SET NULL;

ALTER TABLE pm_schedules
  ADD COLUMN building_id        CHAR(36)      NULL,
  ADD COLUMN location_text      VARCHAR(200)  NULL,
  ADD COLUMN description        VARCHAR(2000) NULL,
  ADD COLUMN maintenance_type   VARCHAR(20)   NOT NULL DEFAULT 'preventive',
  ADD COLUMN category           VARCHAR(40)   NULL,
  ADD COLUMN priority           VARCHAR(10)   NOT NULL DEFAULT 'medium',
  ADD COLUMN team_id            CHAR(36)      NULL,
  ADD COLUMN vendor_id          CHAR(36)      NULL,
  ADD COLUMN estimated_cost     DECIMAL(12,2) NULL,
  ADD COLUMN checklist_json     JSONB          NULL,
  ADD COLUMN start_date         DATE          NULL,
  ADD COLUMN end_date           DATE          NULL,
  ADD COLUMN last_generated_due DATE          NULL,
  ADD COLUMN last_task_id       CHAR(36)      NULL;

UPDATE pm_schedules p JOIN assets a ON a.id = p.asset_id
SET p.building_id = a.building_id
WHERE p.building_id IS NULL;

ALTER TABLE pm_schedules
  ADD CONSTRAINT ck_pm_priority CHECK (priority IN ('low','medium','high','critical'));

ALTER TABLE pm_schedules
  ADD CONSTRAINT ck_pm_type CHECK (maintenance_type IN ('preventive','inspection','amc_service','cleaning','repair'));

ALTER TABLE pm_schedules
  ADD CONSTRAINT ck_pm_every CHECK (frequency_every BETWEEN 1 AND 1000);

ALTER TABLE pm_schedules
  ADD CONSTRAINT ck_pm_lead CHECK (lead_days BETWEEN 0 AND 365);

CREATE INDEX ix_pm_org_active ON pm_schedules (org_id, active, next_due);

ALTER TABLE maintenance_tasks
  ADD COLUMN pm_due_date DATE NULL;

CREATE UNIQUE INDEX uq_tasks_pm_due ON maintenance_tasks (pm_schedule_id, pm_due_date);

INSERT INTO permissions (id, org_id, module, action, perm_key, label) VALUES
  ('5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0001', '11111111-1111-4111-8111-111111111111', 'settings_jobs', 'view', 'settings_jobs.view', 'Settings: Background jobs - view'),
  ('5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0002', '11111111-1111-4111-8111-111111111111', 'settings_jobs', 'edit', 'settings_jobs.edit', 'Settings: Background jobs - edit')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (id, org_id, role_id, permission_id, scope_rule) VALUES
  ('5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0101', '11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-0000000003e8', '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0001', 'all'),
  ('5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0102', '11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-0000000003e8', '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0002', 'all'),
  ('5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0103', '11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-0000000003e9', '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0001', 'all'),
  ('5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0104', '11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-0000000003e9', '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0002', 'all')
ON CONFLICT DO NOTHING;
