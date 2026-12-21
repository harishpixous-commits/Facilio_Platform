ALTER TABLE notifications
  ADD COLUMN email_state VARCHAR(10) NULL DEFAULT 'pending',
  ADD COLUMN emailed_at  TIMESTAMP(6) NULL,
  ADD CONSTRAINT ck_notif_email_state CHECK (email_state IS NULL OR email_state IN ('pending','sent','held','skipped','failed'));

CREATE INDEX IF NOT EXISTS ix_notif_email ON notifications (email_state, created_at);

UPDATE notifications SET email_state = 'skipped' WHERE email_state = 'pending';

INSERT INTO job_schedules (job_key, name, description, enabled, interval_minutes, next_run_at)
VALUES ('notifications.email', 'Alert emails',
        'Emails new alerts to people who get them in real time with email switched on; people on a digest get one summary email instead.',
        1, 1, (NOW() AT TIME ZONE 'UTC'))
ON CONFLICT (job_key) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description;

UPDATE job_schedules
SET description = 'Sends a daily or weekly summary of unread alerts, in the app and by email, to people who chose a digest instead of real-time alerts.'
WHERE job_key = 'notifications.digest';
