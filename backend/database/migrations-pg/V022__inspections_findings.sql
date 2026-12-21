ALTER TABLE inspection_templates
  ADD COLUMN deleted_at TIMESTAMP(6) NULL;

ALTER TABLE inspection_findings
  DROP CONSTRAINT ck_findings_result;

ALTER TABLE inspection_findings
  ALTER COLUMN result TYPE VARCHAR(10),
  ALTER COLUMN result SET NOT NULL,
  ALTER COLUMN result SET DEFAULT 'pending',
  ADD COLUMN required    SMALLINT  NOT NULL DEFAULT 0,
  ADD COLUMN sort_order  INT         NOT NULL DEFAULT 0,
  ADD COLUMN checked_at  TIMESTAMP(6) NULL,
  ADD CONSTRAINT ck_findings_result CHECK (result IN ('pending','pass','fail','na'));

CREATE INDEX IF NOT EXISTS ix_runs_org_inspector ON inspection_runs (org_id, inspector_id, status);
