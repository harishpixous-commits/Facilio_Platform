-- ============================================================================
-- Facilio | V010 - General ledger (double-entry)
-- Ported from MetanicPlatform (capabilities/accounts/ledger). Every money event
-- posts a balanced journal entry; entries are immutable (reverse, never edit).
-- Amounts are DECIMAL(14,2) like Metanic's NUMERIC(14,2).
-- ============================================================================

CREATE TABLE IF NOT EXISTS ledger_accounts (
  id                 CHAR(36)     NOT NULL,
  org_id             CHAR(36)     NOT NULL,
  account_code       VARCHAR(24)  NOT NULL,
  account_name       VARCHAR(120) NOT NULL,
  account_type       VARCHAR(12)  NOT NULL,
  category_code      VARCHAR(24)  NULL,
  parent_account_id  CHAR(36)     NULL,
  is_active          TINYINT(1)   NOT NULL DEFAULT 1,
  is_system          TINYINT(1)   NOT NULL DEFAULT 0,
  created_at         DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at         DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  created_by         CHAR(36)     NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_ledger_accounts_code (org_id, account_code),
  KEY ix_ledger_accounts_type (org_id, account_type),
  CONSTRAINT fk_lacct_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_lacct_parent FOREIGN KEY (parent_account_id) REFERENCES ledger_accounts(id),
  CONSTRAINT ck_lacct_type CHECK (account_type IN ('ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ledger_entries (
  id                      CHAR(36)     NOT NULL,
  org_id                  CHAR(36)     NOT NULL,
  journal_no              VARCHAR(24)  NOT NULL,
  journal_ref             VARCHAR(24)  NOT NULL,
  entry_date              DATE         NOT NULL,
  description             VARCHAR(255) NULL,
  source_type             VARCHAR(40)  NOT NULL DEFAULT 'manual',
  source_reference        VARCHAR(64)  NULL,
  source_idempotency_key  VARCHAR(80)  NULL,
  source_payload_hash     CHAR(64)     NULL,
  reversal_of             CHAR(36)     NULL,
  building_id             CHAR(36)     NULL,
  posted_by               CHAR(36)     NULL,
  posted_at               DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  created_at              DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_ledger_entries_no (org_id, journal_no),
  UNIQUE KEY uq_ledger_entries_idem (org_id, source_type, source_reference, source_idempotency_key),
  KEY ix_ledger_entries_date (org_id, entry_date),
  KEY ix_ledger_entries_source (org_id, source_type, source_reference),
  CONSTRAINT fk_lentry_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_lentry_building FOREIGN KEY (building_id) REFERENCES buildings(id),
  CONSTRAINT fk_lentry_reversal FOREIGN KEY (reversal_of) REFERENCES ledger_entries(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ledger_entry_lines (
  id           CHAR(36)      NOT NULL,
  org_id       CHAR(36)      NOT NULL,
  entry_id     CHAR(36)      NOT NULL,
  account_id   CHAR(36)      NOT NULL,
  line_no      INT            NOT NULL,
  debit        DECIMAL(14,2) NOT NULL DEFAULT 0,
  credit       DECIMAL(14,2) NOT NULL DEFAULT 0,
  description  VARCHAR(255)  NULL,
  created_at   DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  KEY ix_lline_entry (org_id, entry_id),
  KEY ix_lline_account (org_id, account_id),
  CONSTRAINT fk_lline_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_lline_entry FOREIGN KEY (entry_id) REFERENCES ledger_entries(id),
  CONSTRAINT fk_lline_account FOREIGN KEY (account_id) REFERENCES ledger_accounts(id),
  CONSTRAINT ck_lline_non_negative CHECK (debit >= 0 AND credit >= 0),
  CONSTRAINT ck_lline_one_side CHECK (NOT (debit > 0 AND credit > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE OR REPLACE VIEW v_trial_balance AS
SELECT a.org_id,
       a.id                     AS account_id,
       a.account_code           AS account_code,
       a.account_name           AS account_name,
       a.account_type           AS account_type,
       a.category_code          AS category_code,
       COALESCE(SUM(l.debit), 0)  AS total_debit,
       COALESCE(SUM(l.credit), 0) AS total_credit,
       COALESCE(SUM(l.debit), 0) - COALESCE(SUM(l.credit), 0) AS balance
FROM ledger_accounts a
LEFT JOIN ledger_entry_lines l
       ON l.account_id = a.id AND l.org_id = a.org_id
GROUP BY a.org_id, a.id, a.account_code, a.account_name, a.account_type, a.category_code;

-- ---------------------------------------------------------------------------
-- Default chart of accounts for every existing org (owner can edit names later;
-- account_code + account_type stay immutable so history stays coherent).
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO ledger_accounts
  (id, org_id, account_code, account_name, account_type, category_code, is_active, is_system)
SELECT UUID(), o.id, c.code, c.name, c.type, c.category, 1, 1
FROM organizations o
CROSS JOIN (
  SELECT 'CASH'               AS code, 'Cash on hand'              AS name, 'ASSET'     AS type, 'CASH'     AS category
  UNION ALL SELECT 'BANK',              'Bank account',             'ASSET',     'BANK'
  UNION ALL SELECT 'RENT_RECEIVABLE',    'Rent receivable',          'ASSET',     'RECEIVABLE'
  UNION ALL SELECT 'SECURITY_DEPOSIT',   'Security deposits held',   'LIABILITY', 'DEPOSIT'
  UNION ALL SELECT 'CUSTOMER_ADVANCE',   'Customer advances',        'LIABILITY', 'ADVANCE'
  UNION ALL SELECT 'GST_PAYABLE',        'GST payable',              'LIABILITY', 'TAX'
  UNION ALL SELECT 'TDS_PAYABLE',        'TDS payable',              'LIABILITY', 'TAX'
  UNION ALL SELECT 'OWNER_CAPITAL',      'Owner capital',            'EQUITY',    'EQUITY'
  UNION ALL SELECT 'OWNER_DRAWINGS',     'Owner drawings',           'EQUITY',    'EQUITY'
  UNION ALL SELECT 'RENT_INCOME',        'Rent income',              'INCOME',    'RENT'
  UNION ALL SELECT 'PARKING_INCOME',     'Parking income',           'INCOME',    'PARKING'
  UNION ALL SELECT 'MAINTENANCE_INCOME', 'Maintenance / service income', 'INCOME', 'SERVICE'
  UNION ALL SELECT 'LATE_FEE_INCOME',    'Late fee income',          'INCOME',    'PENALTY'
  UNION ALL SELECT 'OTHER_INCOME',       'Other income',             'INCOME',    'OTHER'
  UNION ALL SELECT 'SALARY_EXPENSE',     'Salaries',                 'EXPENSE',   'PAYROLL'
  UNION ALL SELECT 'RENT_EXPENSE',       'Office rent',              'EXPENSE',   'RENT'
  UNION ALL SELECT 'UTILITY_EXPENSE',    'Utilities',                'EXPENSE',   'UTILITY'
  UNION ALL SELECT 'OFFICE_EXPENSE',     'Office supplies',          'EXPENSE',   'OFFICE'
  UNION ALL SELECT 'TRAVEL_EXPENSE',     'Travel and fuel',          'EXPENSE',   'TRAVEL'
  UNION ALL SELECT 'MARKETING_EXPENSE',  'Marketing',                'EXPENSE',   'MARKETING'
  UNION ALL SELECT 'MAINTENANCE_EXPENSE','Repairs and maintenance',  'EXPENSE',   'MAINTENANCE'
  UNION ALL SELECT 'BAD_DEBT_EXPENSE',   'Bad debt write-off',       'EXPENSE',   'WRITE_OFF'
  UNION ALL SELECT 'MISC_EXPENSE',       'Miscellaneous expense',    'EXPENSE',   'OTHER'
) c
WHERE o.deleted_at IS NULL;
