CREATE TABLE IF NOT EXISTS numbering_sequences (
  org_id        CHAR(36)      NOT NULL,
  scope         VARCHAR(128)  NOT NULL,
  current_value BIGINT        NOT NULL DEFAULT 0,
  updated_at    TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (org_id, scope)
);
