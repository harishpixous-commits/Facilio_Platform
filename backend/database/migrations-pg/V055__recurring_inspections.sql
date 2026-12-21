ALTER TABLE inspection_templates
  ADD COLUMN repeat_unit          VARCHAR(10) NULL,
  ADD COLUMN repeat_every         INT         NULL,
  ADD COLUMN repeat_start         DATE        NULL,
  ADD COLUMN repeat_end           DATE        NULL,
  ADD COLUMN repeat_time          CHAR(5)     NULL,
  ADD COLUMN lead_days            INT         NOT NULL DEFAULT 0,
  ADD COLUMN default_inspector_id CHAR(36)    NULL,
  ADD COLUMN next_due             DATE        NULL,
  ADD CONSTRAINT ck_tpl_repeat_unit  CHECK (repeat_unit IS NULL OR repeat_unit IN ('day','week','month','year')),
  ADD CONSTRAINT ck_tpl_repeat_every CHECK (repeat_every IS NULL OR repeat_every BETWEEN 1 AND 365),
  ADD CONSTRAINT ck_tpl_repeat_rule  CHECK (repeat_unit IS NULL OR (repeat_every IS NOT NULL AND repeat_start IS NOT NULL)),
  ADD CONSTRAINT ck_tpl_repeat_end   CHECK (repeat_end IS NULL OR repeat_start IS NULL OR repeat_end >= repeat_start),
  ADD CONSTRAINT ck_tpl_repeat_time  CHECK (repeat_time IS NULL OR REGEXP_LIKE(repeat_time, '^([01][0-9]|2[0-3]):[0-5][0-9]$', 'c')),
  ADD CONSTRAINT ck_tpl_lead_days    CHECK (lead_days BETWEEN 0 AND 60),
  ADD CONSTRAINT fk_tpl_inspector FOREIGN KEY (default_inspector_id) REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS ix_tpl_next_due ON inspection_templates (org_id, next_due);

ALTER TABLE inspection_runs
  ADD COLUMN occurrence_date DATE NULL,
  ADD CONSTRAINT uq_runs_template_occurrence UNIQUE (template_id, occurrence_date);

INSERT INTO job_schedules (job_key, name, description, enabled, interval_minutes, next_run_at)
VALUES ('inspections.recurring', 'Recurring inspections',
        'Creates the next inspection for every template that repeats on a schedule, assigned to its default inspector.',
        1, 60, (NOW() AT TIME ZONE 'UTC'))
ON CONFLICT (job_key) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description;
