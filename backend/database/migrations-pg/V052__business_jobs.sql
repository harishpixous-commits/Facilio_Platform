ALTER TABLE billing_settings
  ADD COLUMN billing_day SMALLINTNOT NULL DEFAULT 1;

ALTER TABLE billing_settings
  ADD CONSTRAINT ck_billing_day CHECK (billing_day BETWEEN 1 AND 28);

ALTER TABLE leases
  ADD COLUMN renewal_alerted_at TIMESTAMP(6) NULL;

ALTER TABLE payment_reminders
  ADD CONSTRAINT uq_reminders_notice UNIQUE (invoice_id, notice_no);

ALTER TABLE quotation_followups
  ADD COLUMN escalated_at TIMESTAMP(6) NULL;

INSERT INTO job_schedules (job_key, name, description, daily_at, interval_minutes) VALUES
  ('billing.nightly', 'Nightly status',
   'Marks unpaid invoices past their due date overdue, raises a renewal alert 90 days before a lease ends, closes leases that have ended and records when spaces became vacant.',
   '01:00', NULL),
  ('billing.generate', 'Monthly bills',
   'On each building''s billing day, creates a draft invoice for every active lease for the month, using the building''s GST rate and payment terms. A lease is never billed twice for the same month.',
   '05:00', NULL),
  ('billing.reminders', 'Payment reminders',
   'Sends payment reminders to the tenant''s contacts before the due date and is missed (on the day after, 7 and 14 days late), where automatic reminders are switched on.',
   NULL, 60),
  ('quotations.escalate', 'Follow-up escalation',
   'Quotation follow-ups that are 5 days overdue are escalated to the quotation owner and the sales managers.',
   NULL, 60),
  ('archive.purge', 'Archive purge',
   'On Sundays, permanently removes records that were deleted more than 90 days ago. Records still referenced by other data are kept.',
   '02:30', NULL)
ON CONFLICT DO NOTHING;
