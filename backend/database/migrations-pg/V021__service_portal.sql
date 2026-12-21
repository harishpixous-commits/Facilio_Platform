ALTER TABLE buildings
  ADD COLUMN portal_token VARCHAR(48) NULL,
  ADD CONSTRAINT ux_buildings_portal_token UNIQUE (portal_token);

ALTER TABLE tenant_requests
  ALTER COLUMN customer_id TYPE CHAR(36),
  ALTER COLUMN customer_id DROP NOT NULL,
  ADD COLUMN building_id CHAR(36) NULL,
  ADD COLUMN space_id CHAR(36) NULL,
  ADD COLUMN source VARCHAR(20) NOT NULL DEFAULT 'console',
  ADD COLUMN reference_no VARCHAR(20) NULL,
  ADD COLUMN requester_name VARCHAR(120) NULL,
  ADD COLUMN requester_email VARCHAR(160) NULL,
  ADD COLUMN requester_phone VARCHAR(30) NULL,
  ADD COLUMN attachment_file_id CHAR(36) NULL;

CREATE INDEX IF NOT EXISTS ix_treq_building ON tenant_requests (org_id, building_id);
