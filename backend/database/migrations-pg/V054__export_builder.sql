ALTER TABLE export_jobs
  ADD COLUMN filters_json JSONB          NULL,
  ADD COLUMN row_count    INT           NULL,
  ADD COLUMN error        VARCHAR(400)  NULL,
  ADD COLUMN started_at   TIMESTAMP(6)   NULL,
  ADD COLUMN finished_at  TIMESTAMP(6)   NULL,
  ADD COLUMN expires_at   TIMESTAMP(6)   NULL,
  DROP CONSTRAINT ck_exports_status,
  ADD CONSTRAINT ck_exports_status CHECK (status IN ('queued','running','done','failed','expired'));

CREATE INDEX IF NOT EXISTS ix_exports_status ON export_jobs (status, created_at);

INSERT INTO job_schedules (job_key, name, description, enabled, interval_minutes, next_run_at)
VALUES ('reports.exports', 'Export builder',
        'Builds queued report exports (CSV, Excel, PDF), tells the person when each is ready, and removes exports older than 7 days.',
        1, 1, (NOW() AT TIME ZONE 'UTC'))
ON CONFLICT (job_key) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description;
