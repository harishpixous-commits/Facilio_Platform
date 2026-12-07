-- Milestone H: public service portal (tenant requests via a building link).
ALTER TABLE buildings
  ADD COLUMN portal_token VARCHAR(48) NULL,
  ADD UNIQUE KEY ux_buildings_portal_token (portal_token);

ALTER TABLE tenant_requests
  MODIFY COLUMN customer_id CHAR(36) NULL,
  ADD COLUMN building_id CHAR(36) NULL,
  ADD COLUMN space_id CHAR(36) NULL,
  ADD COLUMN source VARCHAR(20) NOT NULL DEFAULT 'console',
  ADD COLUMN reference_no VARCHAR(20) NULL,
  ADD COLUMN requester_name VARCHAR(120) NULL,
  ADD COLUMN requester_email VARCHAR(160) NULL,
  ADD COLUMN requester_phone VARCHAR(30) NULL,
  ADD COLUMN attachment_file_id CHAR(36) NULL,
  ADD KEY ix_treq_building (org_id, building_id);
