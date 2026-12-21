CREATE TABLE IF NOT EXISTS visitors (
  id               CHAR(36)      NOT NULL,
  org_id           CHAR(36)      NOT NULL,
  visitor_no       VARCHAR(30)   NOT NULL,
  building_id      CHAR(36)      NOT NULL,
  full_name        VARCHAR(160)  NOT NULL,
  phone            VARCHAR(30)   NULL,
  email            VARCHAR(190)  NULL,
  company_name     VARCHAR(160)  NULL,
  purpose          VARCHAR(40)   NOT NULL DEFAULT 'meeting',
  host_user_id     CHAR(36)      NULL,
  host_customer_id CHAR(36)      NULL,
  host_name        VARCHAR(160)  NULL,
  expected_at      TIMESTAMP(6)   NOT NULL,
  expected_until   TIMESTAMP(6)   NULL,
  status           VARCHAR(20)   NOT NULL DEFAULT 'expected',
  vehicle_no       VARCHAR(30)   NULL,
  notes            VARCHAR(500)  NULL,
  badge_token      CHAR(24)      NOT NULL,
  checked_in_at    TIMESTAMP(6)   NULL,
  checked_in_by    CHAR(36)      NULL,
  checked_out_at   TIMESTAMP(6)   NULL,
  checked_out_by   CHAR(36)      NULL,
  cancel_reason    VARCHAR(300)  NULL,
  created_by       CHAR(36)      NULL,
  created_at       TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at       TIMESTAMP(6)   NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_visitors_no UNIQUE (org_id, visitor_no),
  CONSTRAINT uq_visitors_badge UNIQUE (badge_token),
  CONSTRAINT ck_visitors_status CHECK (status IN ('expected','checked_in','checked_out','cancelled','no_show')),
  CONSTRAINT ck_visitors_purpose CHECK (purpose IN ('meeting','interview','delivery','contractor','vendor','guest','other')),
  CONSTRAINT ck_visitors_window CHECK (expected_until IS NULL OR expected_until > expected_at),
  CONSTRAINT fk_visitors_building FOREIGN KEY (building_id) REFERENCES buildings (id),
  CONSTRAINT fk_visitors_host_user FOREIGN KEY (host_user_id) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT fk_visitors_host_customer FOREIGN KEY (host_customer_id) REFERENCES customers (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS ix_visitors_day ON visitors (org_id, building_id, expected_at);

CREATE INDEX IF NOT EXISTS ix_visitors_status ON visitors (org_id, status, expected_at);

CREATE INDEX IF NOT EXISTS ix_visitors_host ON visitors (org_id, host_user_id);

CREATE TABLE IF NOT EXISTS bookable_resources (
  id           CHAR(36)      NOT NULL,
  org_id       CHAR(36)      NOT NULL,
  building_id  CHAR(36)      NOT NULL,
  floor_id     CHAR(36)      NULL,
  name         VARCHAR(120)  NOT NULL,
  kind         VARCHAR(20)   NOT NULL DEFAULT 'meeting_room',
  capacity     INT           NOT NULL DEFAULT 1,
  amenities    VARCHAR(300)  NULL,
  open_from    TIME          NOT NULL DEFAULT '08:00:00',
  open_to      TIME          NOT NULL DEFAULT '20:00:00',
  max_hours    DECIMAL(4,1)  NOT NULL DEFAULT 4.0,
  active       SMALLINT    NOT NULL DEFAULT 1,
  created_by   CHAR(36)      NULL,
  created_at   TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at   TIMESTAMP(6)   NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_resources_name UNIQUE (org_id, building_id, name),
  CONSTRAINT ck_resources_kind CHECK (kind IN ('meeting_room','desk','amenity')),
  CONSTRAINT ck_resources_capacity CHECK (capacity BETWEEN 1 AND 500),
  CONSTRAINT ck_resources_hours CHECK (open_to > open_from AND max_hours > 0 AND max_hours <= 24),
  CONSTRAINT fk_resources_building FOREIGN KEY (building_id) REFERENCES buildings (id),
  CONSTRAINT fk_resources_floor FOREIGN KEY (floor_id) REFERENCES floors (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS ix_resources_building ON bookable_resources (org_id, building_id, active);

CREATE TABLE IF NOT EXISTS bookings (
  id              CHAR(36)      NOT NULL,
  org_id          CHAR(36)      NOT NULL,
  booking_no      VARCHAR(30)   NOT NULL,
  resource_id     CHAR(36)      NOT NULL,
  title           VARCHAR(160)  NOT NULL,
  booked_by       CHAR(36)      NOT NULL,
  customer_id     CHAR(36)      NULL,
  starts_at       TIMESTAMP(6)   NOT NULL,
  ends_at         TIMESTAMP(6)   NOT NULL,
  attendees       INT           NOT NULL DEFAULT 1,
  notes           VARCHAR(500)  NULL,
  status          VARCHAR(20)   NOT NULL DEFAULT 'confirmed',
  cancel_reason   VARCHAR(300)  NULL,
  cancelled_by    CHAR(36)      NULL,
  cancelled_at    TIMESTAMP(6)   NULL,
  created_at      TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT uq_bookings_no UNIQUE (org_id, booking_no),
  CONSTRAINT ck_bookings_status CHECK (status IN ('confirmed','cancelled')),
  CONSTRAINT ck_bookings_window CHECK (ends_at > starts_at),
  CONSTRAINT ck_bookings_attendees CHECK (attendees BETWEEN 1 AND 500),
  CONSTRAINT fk_bookings_resource FOREIGN KEY (resource_id) REFERENCES bookable_resources (id),
  CONSTRAINT fk_bookings_user FOREIGN KEY (booked_by) REFERENCES users (id),
  CONSTRAINT fk_bookings_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS ix_bookings_slot ON bookings (resource_id, status, starts_at, ends_at);

CREATE INDEX IF NOT EXISTS ix_bookings_user ON bookings (org_id, booked_by, starts_at);

CREATE INDEX IF NOT EXISTS ix_bookings_day ON bookings (org_id, starts_at);

INSERT INTO job_schedules (job_key, name, description, daily_at, interval_minutes) VALUES
  ('visitors.close_day', 'Close the visitor day',
   'Marks visitors who were expected on an earlier day and never arrived as no-shows, and tells hosts whose guests are still signed in visit was due to end.',
   '23:30', NULL)
ON CONFLICT DO NOTHING;

INSERT INTO permissions (id, org_id, module, action, perm_key, label)
SELECT gen_random_uuid()::text, o.id, k.module, k.action, k.perm_key, k.label
FROM organizations o
CROSS JOIN (
  SELECT 'visitors' AS module, 'view' AS action, 'visitors.view' AS perm_key, 'Visitors - view' AS label
  UNION ALL SELECT 'visitors', 'create', 'visitors.create', 'Visitors - register'
  UNION ALL SELECT 'visitors', 'edit',   'visitors.edit',   'Visitors - check in and out'
  UNION ALL SELECT 'visitors', 'export', 'visitors.export', 'Visitors - export'
  UNION ALL SELECT 'bookings', 'view',   'bookings.view',   'Bookings - view'
  UNION ALL SELECT 'bookings', 'create', 'bookings.create', 'Bookings - book'
  UNION ALL SELECT 'bookings', 'edit',   'bookings.edit',   'Bookings - manage rooms and anyone''s bookings'
) k
WHERE NOT EXISTS (SELECT 1 FROM permissions p WHERE p.org_id = o.id AND p.perm_key = k.perm_key);

INSERT INTO role_permissions (id, org_id, role_id, permission_id, scope_rule)
SELECT gen_random_uuid()::text, r.org_id, r.id, p.id, g.scope_rule
FROM roles r
JOIN (
            SELECT 'Owner' AS role_name, 'visitors.view' AS perm_key, 'all' AS scope_rule
  UNION ALL SELECT 'Owner', 'visitors.create', 'all' UNION ALL SELECT 'Owner', 'visitors.edit', 'all' UNION ALL SELECT 'Owner', 'visitors.export', 'all'
  UNION ALL SELECT 'Owner', 'bookings.view', 'all' UNION ALL SELECT 'Owner', 'bookings.create', 'all' UNION ALL SELECT 'Owner', 'bookings.edit', 'all'
  UNION ALL SELECT 'Admin', 'visitors.view', 'all' UNION ALL SELECT 'Admin', 'visitors.create', 'all' UNION ALL SELECT 'Admin', 'visitors.edit', 'all' UNION ALL SELECT 'Admin', 'visitors.export', 'all'
  UNION ALL SELECT 'Admin', 'bookings.view', 'all' UNION ALL SELECT 'Admin', 'bookings.create', 'all' UNION ALL SELECT 'Admin', 'bookings.edit', 'all'
  UNION ALL SELECT 'Facility Manager', 'visitors.view', 'all' UNION ALL SELECT 'Facility Manager', 'visitors.create', 'all'
  UNION ALL SELECT 'Facility Manager', 'visitors.edit', 'all' UNION ALL SELECT 'Facility Manager', 'visitors.export', 'all'
  UNION ALL SELECT 'Facility Manager', 'bookings.view', 'all' UNION ALL SELECT 'Facility Manager', 'bookings.create', 'all' UNION ALL SELECT 'Facility Manager', 'bookings.edit', 'all'
  UNION ALL SELECT 'Accountant', 'visitors.view', 'own' UNION ALL SELECT 'Accountant', 'visitors.create', 'own'
  UNION ALL SELECT 'Accountant', 'bookings.view', 'all' UNION ALL SELECT 'Accountant', 'bookings.create', 'all'
  UNION ALL SELECT 'Technician', 'bookings.view', 'all' UNION ALL SELECT 'Technician', 'bookings.create', 'all'
  UNION ALL SELECT 'Viewer', 'visitors.view', 'all' UNION ALL SELECT 'Viewer', 'bookings.view', 'all'
) g ON g.role_name = r.name
JOIN permissions p ON p.org_id = r.org_id AND p.perm_key = g.perm_key
WHERE r.deleted_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM role_permissions x WHERE x.role_id = r.id AND x.permission_id = p.id);

INSERT INTO bookable_resources (id, org_id, building_id, name, kind, capacity, amenities, max_hours)
SELECT gen_random_uuid()::text, b.org_id, b.id, r.name, r.kind, r.capacity, r.amenities, r.max_hours
FROM buildings b
JOIN organizations o ON o.id = b.org_id AND o.id = '11111111-1111-4111-8111-111111111111'
CROSS JOIN (
            SELECT 'Meeting room A' AS name, 'meeting_room' AS kind, 6 AS capacity, 'TV screen, whiteboard' AS amenities, 4.0 AS max_hours
  UNION ALL SELECT 'Meeting room B', 'meeting_room', 4, 'Whiteboard', 4.0
  UNION ALL SELECT 'Board room', 'meeting_room', 14, 'Video conferencing, TV screen', 8.0
  UNION ALL SELECT 'Hot desk 1', 'desk', 1, 'Monitor', 10.0
  UNION ALL SELECT 'Hot desk 2', 'desk', 1, 'Monitor', 10.0
  UNION ALL SELECT 'Hot desk 3', 'desk', 1, NULL, 10.0
  UNION ALL SELECT 'Hot desk 4', 'desk', 1, NULL, 10.0
) r
WHERE b.deleted_at IS NULL
ON CONFLICT DO NOTHING;
