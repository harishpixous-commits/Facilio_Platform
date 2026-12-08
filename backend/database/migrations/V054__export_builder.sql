-- V054: export builder (doc 06 "Export builder — builds large CSV, XLSX and PDF
-- exports, on demand"). POST /reports/exports queues a row; the reports.exports
-- job builds the file, stores it in files, and tells the person it is ready.
-- Finished files are kept for 7 days, then removed by the same job.

ALTER TABLE export_jobs
  ADD COLUMN filters_json JSON          NULL AFTER format,
  ADD COLUMN row_count    INT           NULL AFTER file_id,
  ADD COLUMN error        VARCHAR(400)  NULL AFTER row_count,
  ADD COLUMN started_at   DATETIME(6)   NULL AFTER error,
  ADD COLUMN finished_at  DATETIME(6)   NULL AFTER started_at,
  ADD COLUMN expires_at   DATETIME(6)   NULL AFTER finished_at,
  DROP CHECK ck_exports_status,
  ADD CONSTRAINT ck_exports_status CHECK (status IN ('queued','running','done','failed','expired')),
  ADD KEY ix_exports_status (status, created_at);

-- Every minute; a new export also asks for an immediate run.
INSERT INTO job_schedules (job_key, name, description, enabled, interval_minutes, next_run_at)
VALUES ('reports.exports', 'Export builder',
        'Builds queued report exports (CSV, Excel, PDF), tells the person when each is ready, and removes exports older than 7 days.',
        1, 1, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description);
