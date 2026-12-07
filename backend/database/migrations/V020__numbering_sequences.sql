-- Atomic per-org, per-scope number sequences (fixes B-020 race condition).
CREATE TABLE IF NOT EXISTS numbering_sequences (
    org_id      CHAR(36)      NOT NULL,
    scope       VARCHAR(128)  NOT NULL,
    last_value  BIGINT        NOT NULL DEFAULT 0,
    updated_at  DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (org_id, scope)
) ENGINE=InnoDB;
