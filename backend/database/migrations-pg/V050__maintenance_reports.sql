CREATE TABLE IF NOT EXISTS maintenance_report_subscriptions (
  id          CHAR(36)     NOT NULL,
  org_id      CHAR(36)     NOT NULL,
  user_id     CHAR(36)     NOT NULL,
  frequency   VARCHAR(10)  NOT NULL DEFAULT 'weekly',
  building_id CHAR(36)     NULL,
  last_sent_on DATE        NULL,
  created_at  TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT uq_mrs_user UNIQUE (org_id, user_id),
  CONSTRAINT ck_mrs_frequency CHECK (frequency IN ('weekly','monthly')),
  CONSTRAINT fk_mrs_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_mrs_building FOREIGN KEY (building_id) REFERENCES buildings (id) ON DELETE SET NULL
);

INSERT INTO job_schedules (job_key, name, description, daily_at, interval_minutes) VALUES
  ('maintenance.report', 'Maintenance report email',
   'Emails the maintenance report (work done, response and repair times, SLA and preventive compliance, cost) to people who subscribed: weekly on Mondays, monthly on the 1st.',
   '07:00', NULL)
ON CONFLICT DO NOTHING;

CREATE INDEX ix_tasks_org_created   ON maintenance_tasks (org_id, created_at);

CREATE INDEX ix_tasks_org_completed ON maintenance_tasks (org_id, completed_at);
