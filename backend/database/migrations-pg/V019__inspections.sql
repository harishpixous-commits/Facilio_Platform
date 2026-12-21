CREATE TABLE IF NOT EXISTS inspection_templates (
  id            CHAR(36)     NOT NULL,
  org_id        CHAR(36)     NOT NULL,
  name          VARCHAR(120) NOT NULL,
  description   VARCHAR(400) NULL,
  building_id   CHAR(36)     NULL,
  asset_id      CHAR(36)     NULL,
  location_text VARCHAR(120) NULL,
  category      VARCHAR(40)  NULL,
  active        SMALLINT   NOT NULL DEFAULT 1,
  created_by    CHAR(36)     NULL,
  created_at    TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
);

CREATE INDEX IF NOT EXISTS ix_tpl_org_active ON inspection_templates (org_id, active);

CREATE INDEX IF NOT EXISTS ix_tpl_org_building ON inspection_templates (org_id, building_id);

CREATE TABLE IF NOT EXISTS inspection_template_items (
  id              CHAR(36)     NOT NULL,
  org_id          CHAR(36)     NOT NULL,
  template_id     CHAR(36)     NOT NULL,
  sort_order      INT          NOT NULL DEFAULT 0,
  title           VARCHAR(240) NOT NULL,
  required        SMALLINT   NOT NULL DEFAULT 0,
  expected_result VARCHAR(120) NULL,
  created_at      TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_tpl_items_tpl FOREIGN KEY (template_id) REFERENCES inspection_templates(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ix_tpl_items_tpl ON inspection_template_items (org_id, template_id, sort_order);

CREATE TABLE IF NOT EXISTS inspection_runs (
  id             CHAR(36)     NOT NULL,
  org_id         CHAR(36)     NOT NULL,
  template_id    CHAR(36)     NULL,
  title          VARCHAR(200) NOT NULL,
  building_id    CHAR(36)     NULL,
  asset_id       CHAR(36)     NULL,
  location_text  VARCHAR(120) NULL,
  status         VARCHAR(20)  NOT NULL DEFAULT 'scheduled',
  scheduled_for  TIMESTAMP(6)  NULL,
  started_at     TIMESTAMP(6)  NULL,
  completed_at   TIMESTAMP(6)  NULL,
  inspector_id   CHAR(36)     NULL,
  findings_total INT          NOT NULL DEFAULT 0,
  pass_count     INT          NOT NULL DEFAULT 0,
  fail_count     INT          NOT NULL DEFAULT 0,
  notes          TEXT         NULL,
  created_by     CHAR(36)     NULL,
  created_at     TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT ck_runs_status CHECK (status IN ('scheduled','in_progress','completed','cancelled'))
);

CREATE INDEX IF NOT EXISTS ix_runs_org_status ON inspection_runs (org_id, status, scheduled_for);

CREATE INDEX IF NOT EXISTS ix_runs_org_building ON inspection_runs (org_id, building_id);

CREATE INDEX IF NOT EXISTS ix_runs_org_asset ON inspection_runs (org_id, asset_id);

CREATE TABLE IF NOT EXISTS inspection_findings (
  id            CHAR(36)     NOT NULL,
  org_id        CHAR(36)     NOT NULL,
  run_id        CHAR(36)     NOT NULL,
  item_id       CHAR(36)     NULL,
  item_title    VARCHAR(240) NOT NULL,
  result        VARCHAR(10)  NOT NULL,
  remark        VARCHAR(400) NULL,
  photo_file_id CHAR(36)     NULL,
  work_order_id CHAR(36)     NULL,
  created_by    CHAR(36)     NULL,
  created_at    TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT ck_findings_result CHECK (result IN ('pass','fail','na')),
  CONSTRAINT fk_findings_run FOREIGN KEY (run_id) REFERENCES inspection_runs(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ix_findings_run ON inspection_findings (org_id, run_id);
