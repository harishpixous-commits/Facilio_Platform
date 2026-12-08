-- V055: recurring inspections (owner question 14, default "templates can repeat on a
-- schedule, like preventive plans"). A template with a repeat rule raises one
-- inspection per occurrence, lead_days before it is due, assigned to its default
-- inspector. The unique key on (template_id, occurrence_date) means a run of the
-- job can never create the same occurrence twice. Inspections made by hand keep
-- occurrence_date NULL.

ALTER TABLE inspection_templates
  ADD COLUMN repeat_unit          VARCHAR(10) NULL AFTER active,
  ADD COLUMN repeat_every         INT         NULL AFTER repeat_unit,
  ADD COLUMN repeat_start         DATE        NULL AFTER repeat_every,
  ADD COLUMN repeat_end           DATE        NULL AFTER repeat_start,
  ADD COLUMN repeat_time          CHAR(5)     NULL AFTER repeat_end,
  ADD COLUMN lead_days            INT         NOT NULL DEFAULT 0 AFTER repeat_time,
  ADD COLUMN default_inspector_id CHAR(36)    NULL AFTER lead_days,
  ADD COLUMN next_due             DATE        NULL AFTER default_inspector_id,
  ADD CONSTRAINT ck_tpl_repeat_unit  CHECK (repeat_unit IS NULL OR repeat_unit IN ('day','week','month','year')),
  ADD CONSTRAINT ck_tpl_repeat_every CHECK (repeat_every IS NULL OR repeat_every BETWEEN 1 AND 365),
  ADD CONSTRAINT ck_tpl_repeat_rule  CHECK (repeat_unit IS NULL OR (repeat_every IS NOT NULL AND repeat_start IS NOT NULL)),
  ADD CONSTRAINT ck_tpl_repeat_end   CHECK (repeat_end IS NULL OR repeat_start IS NULL OR repeat_end >= repeat_start),
  ADD CONSTRAINT ck_tpl_repeat_time  CHECK (repeat_time IS NULL OR REGEXP_LIKE(repeat_time, '^([01][0-9]|2[0-3]):[0-5][0-9]$', 'c')),
  ADD CONSTRAINT ck_tpl_lead_days    CHECK (lead_days BETWEEN 0 AND 60),
  ADD CONSTRAINT fk_tpl_inspector FOREIGN KEY (default_inspector_id) REFERENCES users(id) ON DELETE SET NULL,
  ADD KEY ix_tpl_next_due (org_id, next_due);

ALTER TABLE inspection_runs
  ADD COLUMN occurrence_date DATE NULL AFTER scheduled_for,
  ADD UNIQUE KEY uq_runs_template_occurrence (template_id, occurrence_date);

-- Hourly, so each organisation's new day is picked up soon after its midnight.
INSERT INTO job_schedules (job_key, name, description, enabled, interval_minutes, next_run_at)
VALUES ('inspections.recurring', 'Recurring inspections',
        'Creates the next inspection for every template that repeats on a schedule, assigned to its default inspector.',
        1, 60, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description);
