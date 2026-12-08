-- ============================================================================
-- Facilio | V050 - Maintenance reports (milestone K)
--
-- The report figures are read from maintenance_tasks, work_order_labour and
-- stock_movements; nothing is copied. This migration adds:
--   * maintenance_report_subscriptions: who gets the report by email, weekly
--     (Mondays) or monthly (the 1st), and for which building;
--   * the job that sends those emails;
--   * indexes for the report's date and cost queries.
-- Claude uses V050-V069 while Codebuff uses V026-V049 (docs/CODEBUFF_PROMPT.md §0).
-- ============================================================================

CREATE TABLE IF NOT EXISTS maintenance_report_subscriptions (
  id          CHAR(36)     NOT NULL,
  org_id      CHAR(36)     NOT NULL,
  user_id     CHAR(36)     NOT NULL,
  frequency   VARCHAR(10)  NOT NULL DEFAULT 'weekly',
  building_id CHAR(36)     NULL,
  last_sent_on DATE        NULL,
  created_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_mrs_user (org_id, user_id),
  CONSTRAINT ck_mrs_frequency CHECK (frequency IN ('weekly','monthly')),
  CONSTRAINT fk_mrs_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_mrs_building FOREIGN KEY (building_id) REFERENCES buildings (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO job_schedules (job_key, name, description, daily_at, interval_minutes) VALUES
  ('maintenance.report', 'Maintenance report email',
   'Emails the maintenance report (work done, response and repair times, SLA and preventive compliance, cost) to people who subscribed: weekly on Mondays, monthly on the 1st.',
   '07:00', NULL);

-- Report queries filter by created date and completed date per organisation.
-- (stock_movements already has ix_movements_task.)
CREATE INDEX ix_tasks_org_created   ON maintenance_tasks (org_id, created_at);
CREATE INDEX ix_tasks_org_completed ON maintenance_tasks (org_id, completed_at);
