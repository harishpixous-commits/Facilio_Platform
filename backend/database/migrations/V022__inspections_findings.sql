-- ============================================================================
-- Facilio | V022 - Inspections: real findings (fixes to V019)
--
-- * Templates can be deleted (soft delete) without losing past inspections.
-- * Findings start as 'pending' (not yet inspected) instead of 'pass', so an
--   inspection can only be completed once every required item was checked.
-- * Each finding keeps whether its item was required and its order, because
--   template items are replaced when a template is edited.
-- ============================================================================

ALTER TABLE inspection_templates ADD COLUMN deleted_at DATETIME(6) NULL AFTER updated_at;

ALTER TABLE inspection_findings DROP CHECK ck_findings_result;
ALTER TABLE inspection_findings
  MODIFY COLUMN result VARCHAR(10) NOT NULL DEFAULT 'pending',
  ADD COLUMN required    TINYINT(1)  NOT NULL DEFAULT 0 AFTER item_title,
  ADD COLUMN sort_order  INT         NOT NULL DEFAULT 0 AFTER required,
  ADD COLUMN checked_at  DATETIME(6) NULL AFTER work_order_id,
  ADD CONSTRAINT ck_findings_result CHECK (result IN ('pending','pass','fail','na'));

ALTER TABLE inspection_runs ADD KEY ix_runs_org_inspector (org_id, inspector_id, status);
