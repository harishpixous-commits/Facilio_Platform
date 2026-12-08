-- V057: alerts by email, and what a digest means (owner question 17, default
-- "a digest holds back individual email alerts, sends one email summary, and keeps
-- in-app alerts"). Until now the email switches in Settings › Channels did nothing.
--
-- Every new notification starts as email_state 'pending'. The notifications.email
-- job (every minute) decides per alert: sent to people on real-time with email on
-- for that category; 'held' for people on a daily or weekly digest (their digest
-- email covers it); 'skipped' when email is off for the category, mail is not set
-- up, or the alert is over a day old. In-app alerts are unchanged.

ALTER TABLE notifications
  ADD COLUMN email_state VARCHAR(10) NULL DEFAULT 'pending' AFTER entity_id,
  ADD COLUMN emailed_at  DATETIME(6) NULL AFTER email_state,
  ADD CONSTRAINT ck_notif_email_state CHECK (email_state IS NULL OR email_state IN ('pending','sent','held','skipped','failed')),
  ADD KEY ix_notif_email (email_state, created_at);

-- Alerts from before this change are not emailed now.
UPDATE notifications SET email_state = 'skipped' WHERE email_state = 'pending';

INSERT INTO job_schedules (job_key, name, description, enabled, interval_minutes, next_run_at)
VALUES ('notifications.email', 'Alert emails',
        'Emails new alerts to people who get them in real time with email switched on; people on a digest get one summary email instead.',
        1, 1, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description);

UPDATE job_schedules
SET description = 'Sends a daily or weekly summary of unread alerts, in the app and by email, to people who chose a digest instead of real-time alerts.'
WHERE job_key = 'notifications.digest';
