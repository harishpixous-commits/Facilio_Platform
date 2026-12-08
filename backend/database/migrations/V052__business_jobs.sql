-- ============================================================================
-- Facilio | V052 - The background jobs from API document 06 that were missing
--
--   billing.nightly      01:00  overdue invoices, lease renewal alerts (90 days),
--                               expired leases, vacant-since dates on spaces
--   billing.generate     05:00  draft invoices for active leases on each building's
--                               billing day (once per lease per month)
--   billing.reminders    hourly payment reminders before the due date and after it
--                               is missed, by the building's billing settings
--   quotations.escalate  hourly follow-ups overdue by 5 days go to the manager (QTN-09)
--   archive.purge        Sunday records deleted more than 90 days ago are removed
--
-- Columns added here make each job safe to run again: a lease is alerted once,
-- a reminder notice is sent once, a follow-up is escalated once.
-- Claude uses V050-V069 while Codebuff uses V026-V049 (docs/CODEBUFF_PROMPT.md §0).
-- ============================================================================

-- Billing day of the month per building (SRS: "Drafts created on billing day").
ALTER TABLE billing_settings ADD COLUMN billing_day TINYINT NOT NULL DEFAULT 1 AFTER billing_cycle;
ALTER TABLE billing_settings ADD CONSTRAINT ck_billing_day CHECK (billing_day BETWEEN 1 AND 28);

-- Lease renewal alert sent once, 90 days before the end (SRS goal "No lease ends unnoticed").
ALTER TABLE leases ADD COLUMN renewal_alerted_at DATETIME(6) NULL;

-- One reminder per invoice per notice (1 = before due, 2 = due day passed, 3 = 7 days late, 4 = 14 days late).
ALTER TABLE payment_reminders ADD UNIQUE KEY uq_reminders_notice (invoice_id, notice_no);

-- A follow-up is escalated once.
ALTER TABLE quotation_followups ADD COLUMN escalated_at DATETIME(6) NULL;
-- (quotation_followups already has ix_followups_due.)

INSERT IGNORE INTO job_schedules (job_key, name, description, daily_at, interval_minutes) VALUES
  ('billing.nightly', 'Nightly status',
   'Marks unpaid invoices past their due date overdue, raises a renewal alert 90 days before a lease ends, closes leases that have ended and records when spaces became vacant.',
   '01:00', NULL),
  ('billing.generate', 'Monthly bills',
   'On each building''s billing day, creates a draft invoice for every active lease for the month, using the building''s GST rate and payment terms. A lease is never billed twice for the same month.',
   '05:00', NULL),
  ('billing.reminders', 'Payment reminders',
   'Sends payment reminders to the tenant''s contacts before the due date and after it is missed (on the day after, 7 and 14 days late), where automatic reminders are switched on.',
   NULL, 60),
  ('quotations.escalate', 'Follow-up escalation',
   'Quotation follow-ups that are 5 days overdue are escalated to the quotation owner and the sales managers.',
   NULL, 60),
  ('archive.purge', 'Archive purge',
   'On Sundays, permanently removes records that were deleted more than 90 days ago. Records still referenced by other data are kept.',
   '02:30', NULL);
