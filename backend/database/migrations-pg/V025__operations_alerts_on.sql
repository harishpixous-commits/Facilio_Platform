UPDATE notification_preferences
SET in_app = 1,
    email  = 1,
    push   = 1
WHERE category = 'operations'
  AND in_app = 0
  AND email  = 0
  AND push   = 0
  AND sms    = 0;
