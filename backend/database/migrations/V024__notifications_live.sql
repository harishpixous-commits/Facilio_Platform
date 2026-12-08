-- Milestone I: live notifications.
-- Users choose real-time, daily or weekly in Settings > Channels; the digest job
-- (notifications.digest) sends one in-app summary of unread alerts for daily and
-- weekly subscribers. Channel preferences already live in notification_preferences.

INSERT IGNORE INTO job_schedules (job_key, name, description, daily_at, interval_minutes) VALUES
  ('notifications.digest', 'Notification digest',
   'Sends a daily or weekly in-app summary of unread alerts to users who chose a digest instead of real-time notifications.', '08:00', NULL);

-- The unread count query is already covered by ix_notif_user (org_id, user_id, read_at).
