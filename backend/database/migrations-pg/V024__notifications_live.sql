INSERT INTO job_schedules (job_key, name, description, daily_at, interval_minutes) VALUES
  ('notifications.digest', 'Notification digest',
   'Sends a daily or weekly in-app summary of unread alerts to users who chose a digest instead of real-time notifications.', '08:00', NULL)
ON CONFLICT DO NOTHING;
