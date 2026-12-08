-- ============================================================================
-- Facilio | V025 - Operations alerts reach people again (B-045)
--
-- The startup seeder created notification_preferences for a category list that
-- left out 'operations', so every user got that row with in-app, email and push
-- switched off. The asset warranty / AMC / document expiry job notifies under
-- 'operations', so those alerts were written to expiry_alerts but never reached
-- anybody's inbox.
--
-- Only rows that are off on every channel are turned back on: those were the
-- unusable defaults, not a choice somebody made. A user who has deliberately
-- switched a channel on keeps their settings.
-- ============================================================================

UPDATE notification_preferences
SET in_app = 1,
    email  = 1,
    push   = 1
WHERE category = 'operations'
  AND in_app = 0
  AND email  = 0
  AND push   = 0
  AND sms    = 0;
