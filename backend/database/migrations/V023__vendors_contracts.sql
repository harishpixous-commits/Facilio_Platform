-- ============================================================================
-- Facilio | V023 - Vendors and contracts (milestone F)
--
-- * Vendors get an address, payment terms and notes.
-- * amc_contracts (V006, until now with no screen) becomes the vendor
--   contract register: AMC, service, supply or other, per building, with the
--   signed copy, visits per year, notice period and auto-renewal. Assets keep
--   pointing to their AMC through assets.amc_id; the assets.expiry job
--   already alerts 90 and 30 days before a contract ends.
-- ============================================================================

ALTER TABLE vendors
  ADD COLUMN address       VARCHAR(300) NULL AFTER gstin,
  ADD COLUMN city          VARCHAR(80)  NULL AFTER address,
  ADD COLUMN payment_terms INT          NULL AFTER city,
  ADD COLUMN notes         TEXT         NULL AFTER payment_terms,
  ADD CONSTRAINT ck_vendors_terms CHECK (payment_terms IS NULL OR payment_terms BETWEEN 0 AND 365);

ALTER TABLE amc_contracts
  ADD COLUMN title         VARCHAR(160) NULL AFTER contract_no,
  ADD COLUMN contract_type VARCHAR(20)  NOT NULL DEFAULT 'amc' AFTER title,
  ADD COLUMN building_id   CHAR(36)     NULL AFTER vendor_id,
  ADD COLUMN visits_per_year INT        NULL AFTER annual_cost,
  ADD COLUMN notice_days   INT          NOT NULL DEFAULT 30 AFTER visits_per_year,
  ADD COLUMN auto_renew    TINYINT(1)   NOT NULL DEFAULT 0 AFTER notice_days,
  ADD COLUMN file_id       CHAR(36)     NULL AFTER terms,
  ADD KEY ix_amc_vendor (org_id, vendor_id, end_date),
  ADD CONSTRAINT ck_amc_type CHECK (contract_type IN ('amc','service','supply','other')),
  ADD CONSTRAINT ck_amc_dates CHECK (end_date >= start_date),
  ADD CONSTRAINT ck_amc_cost CHECK (annual_cost >= 0),
  ADD CONSTRAINT ck_amc_visits CHECK (visits_per_year IS NULL OR visits_per_year BETWEEN 0 AND 366),
  ADD CONSTRAINT ck_amc_notice CHECK (notice_days BETWEEN 0 AND 365),
  ADD CONSTRAINT fk_amc_building FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE SET NULL;

UPDATE amc_contracts SET title = CONCAT('AMC ', COALESCE(contract_no, '')) WHERE title IS NULL;

-- Vendor work is scored on the work orders given to the vendor.
CREATE INDEX ix_tasks_org_vendor ON maintenance_tasks (org_id, vendor_id, status);
