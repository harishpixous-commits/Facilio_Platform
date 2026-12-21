ALTER TABLE vendors
  ADD COLUMN address       VARCHAR(300) NULL,
  ADD COLUMN city          VARCHAR(80)  NULL,
  ADD COLUMN payment_terms INT          NULL,
  ADD COLUMN notes         TEXT         NULL,
  ADD CONSTRAINT ck_vendors_terms CHECK (payment_terms IS NULL OR payment_terms BETWEEN 0 AND 365);

ALTER TABLE amc_contracts
  ADD COLUMN title         VARCHAR(160) NULL,
  ADD COLUMN contract_type VARCHAR(20)  NOT NULL DEFAULT 'amc',
  ADD COLUMN building_id   CHAR(36)     NULL,
  ADD COLUMN visits_per_year INT        NULL,
  ADD COLUMN notice_days   INT          NOT NULL DEFAULT 30,
  ADD COLUMN auto_renew    SMALLINT   NOT NULL DEFAULT 0,
  ADD COLUMN file_id       CHAR(36)     NULL,
  ADD CONSTRAINT ck_amc_type CHECK (contract_type IN ('amc','service','supply','other')),
  ADD CONSTRAINT ck_amc_dates CHECK (end_date >= start_date),
  ADD CONSTRAINT ck_amc_cost CHECK (annual_cost >= 0),
  ADD CONSTRAINT ck_amc_visits CHECK (visits_per_year IS NULL OR visits_per_year BETWEEN 0 AND 366),
  ADD CONSTRAINT ck_amc_notice CHECK (notice_days BETWEEN 0 AND 365),
  ADD CONSTRAINT fk_amc_building FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS ix_amc_vendor ON amc_contracts (org_id, vendor_id, end_date);

UPDATE amc_contracts SET title = CONCAT('AMC ', COALESCE(contract_no, '')) WHERE title IS NULL;

CREATE INDEX ix_tasks_org_vendor ON maintenance_tasks (org_id, vendor_id, status);
