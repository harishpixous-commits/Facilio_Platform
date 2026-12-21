UPDATE demo_payment_settings
SET prices = JSON_SET(
    COALESCE(prices, JSON_OBJECT()),
    '$."service-intake"', 18000,
    '$."service-dispatch"', 22000,
    '$."vendor-coordination"', 15000,
    '$."invoice-processing"', 20000,
    '$."building-compliance"', 19000,
    '$."procurement-sourcing"', 17000,
    '$."reporting-agent"', 14000,
    '$."alarm-triage"', 21000
  ),
  updated_at = (NOW() AT TIME ZONE 'UTC')
WHERE org_id = '11111111-1111-4111-8111-111111111111';
