-- ============================================================================
-- Facilio | V002 - Building inventory: floors, spaces and parking
-- Source: FAC-DB-04 section 4.2
-- ============================================================================

CREATE TABLE IF NOT EXISTS floors (
  id           CHAR(36)    NOT NULL,
  org_id       CHAR(36)    NOT NULL,
  building_id  CHAR(36)    NOT NULL,
  level_no     INT         NOT NULL,
  label        VARCHAR(40) NOT NULL,
  plan_file_id CHAR(36)    NULL,
  created_at   DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at   DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  created_by   CHAR(36)    NULL,
  archived_at  DATETIME(6) NULL,
  deleted_at   DATETIME(6) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_floors_building_level (building_id, level_no),
  CONSTRAINT fk_floors_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_floors_building FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE,
  CONSTRAINT fk_floors_plan FOREIGN KEY (plan_file_id) REFERENCES files(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS space_types (
  id                    CHAR(36)      NOT NULL,
  org_id                CHAR(36)      NOT NULL,
  name                  VARCHAR(60)   NOT NULL,
  default_rate_per_sqft DECIMAL(10,2) NOT NULL DEFAULT 0,
  created_at            DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at            DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  created_by            CHAR(36)      NULL,
  archived_at           DATETIME(6)   NULL,
  deleted_at            DATETIME(6)   NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_space_types_name (org_id, name),
  CONSTRAINT fk_space_types_org FOREIGN KEY (org_id) REFERENCES organizations(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS spaces (
  id                  CHAR(36)      NOT NULL,
  org_id              CHAR(36)      NOT NULL,
  building_id         CHAR(36)      NOT NULL,
  floor_id            CHAR(36)      NULL,
  code                VARCHAR(30)   NOT NULL,
  space_type_id       CHAR(36)      NULL,
  area_sqft           DECIMAL(12,2) NOT NULL DEFAULT 0,
  base_rent           DECIMAL(12,2) NOT NULL DEFAULT 0,
  status              VARCHAR(20)   NOT NULL DEFAULT 'available',
  available_from      DATE          NULL,
  vacant_since        DATE          NULL,
  current_customer_id CHAR(36)      NULL,
  max_occupancy       INT           NULL,
  created_at          DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at          DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  created_by          CHAR(36)      NULL,
  archived_at         DATETIME(6)   NULL,
  deleted_at          DATETIME(6)   NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_spaces_code (org_id, code),
  KEY ix_spaces_status (org_id, status),
  KEY ix_spaces_building (building_id),
  KEY ix_spaces_floor (floor_id),
  CONSTRAINT fk_spaces_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_spaces_building FOREIGN KEY (building_id) REFERENCES buildings(id),
  CONSTRAINT fk_spaces_floor FOREIGN KEY (floor_id) REFERENCES floors(id) ON DELETE SET NULL,
  CONSTRAINT fk_spaces_type FOREIGN KEY (space_type_id) REFERENCES space_types(id),
  CONSTRAINT ck_spaces_status CHECK (status IN ('available','occupied','reserved','maintenance','blocked'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS parking_zones (
  id          CHAR(36)    NOT NULL,
  org_id      CHAR(36)    NOT NULL,
  building_id CHAR(36)    NOT NULL,
  zone_code   VARCHAR(20) NOT NULL,
  level_label VARCHAR(30) NULL,
  created_at  DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at  DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  created_by  CHAR(36)    NULL,
  archived_at DATETIME(6) NULL,
  deleted_at  DATETIME(6) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_zones_code (org_id, building_id, zone_code),
  CONSTRAINT fk_zones_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_zones_building FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS parking_slots (
  id          CHAR(36)      NOT NULL,
  org_id      CHAR(36)      NOT NULL,
  zone_id     CHAR(36)      NOT NULL,
  slot_no     VARCHAR(20)   NOT NULL,
  vehicle_type VARCHAR(20)  NOT NULL DEFAULT 'four_wheeler',
  is_ev       TINYINT(1)    NOT NULL DEFAULT 0,
  is_vip      TINYINT(1)    NOT NULL DEFAULT 0,
  status      VARCHAR(20)   NOT NULL DEFAULT 'available',
  hourly_rate DECIMAL(8,2)  NOT NULL DEFAULT 0,
  created_at  DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at  DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  created_by  CHAR(36)      NULL,
  archived_at DATETIME(6)   NULL,
  deleted_at  DATETIME(6)   NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_slots_no (zone_id, slot_no),
  KEY ix_slots_status (org_id, status),
  CONSTRAINT fk_slots_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_slots_zone FOREIGN KEY (zone_id) REFERENCES parking_zones(id) ON DELETE CASCADE,
  CONSTRAINT ck_slots_status CHECK (status IN ('available','occupied','reserved','maintenance','blocked')),
  CONSTRAINT ck_slots_vehicle CHECK (vehicle_type IN ('two_wheeler','four_wheeler'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS parking_rates (
  id           CHAR(36)     NOT NULL,
  org_id       CHAR(36)     NOT NULL,
  building_id  CHAR(36)     NOT NULL,
  vehicle_type VARCHAR(20)  NOT NULL,
  hourly_rate  DECIMAL(8,2) NOT NULL DEFAULT 0,
  created_at   DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at   DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_rates_building_vehicle (org_id, building_id, vehicle_type),
  CONSTRAINT fk_rates_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_rates_building FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS parking_allocations (
  id             CHAR(36)    NOT NULL,
  org_id         CHAR(36)    NOT NULL,
  slot_id        CHAR(36)    NOT NULL,
  customer_id    CHAR(36)    NULL,
  lease_id       CHAR(36)    NULL,
  person_name    VARCHAR(120) NULL,
  vehicle_no     VARCHAR(20) NULL,
  status         VARCHAR(20) NOT NULL DEFAULT 'requested',
  start_date     DATE        NULL,
  end_date       DATE        NULL,
  approved_by    CHAR(36)    NULL,
  payment_status VARCHAR(20) NOT NULL DEFAULT 'pending',
  created_at     DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at     DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  created_by     CHAR(36)    NULL,
  archived_at    DATETIME(6) NULL,
  deleted_at     DATETIME(6) NULL,
  PRIMARY KEY (id),
  KEY ix_palloc_slot (slot_id),
  CONSTRAINT fk_palloc_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_palloc_slot FOREIGN KEY (slot_id) REFERENCES parking_slots(id),
  CONSTRAINT ck_palloc_status CHECK (status IN ('requested','reserved','active','ended','rejected')),
  CONSTRAINT ck_palloc_payment CHECK (payment_status IN ('paid','pending'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS space_requirements (
  id                 CHAR(36)      NOT NULL,
  org_id             CHAR(36)      NOT NULL,
  customer_id        CHAR(36)      NULL,
  building_id        CHAR(36)      NULL,
  required_area_sqft DECIMAL(10,2) NOT NULL DEFAULT 0,
  preferred_floor_id CHAR(36)      NULL,
  space_type_id      CHAR(36)      NULL,
  move_in_date       DATE          NULL,
  occupancy_people   INT           NULL,
  budget_per_month   DECIMAL(12,2) NULL,
  lease_term_months  INT           NULL,
  parking_required   TINYINT(1)    NOT NULL DEFAULT 0,
  parking_2w_slots   INT           NOT NULL DEFAULT 0,
  parking_4w_slots   INT           NOT NULL DEFAULT 0,
  notes              TEXT          NULL,
  created_at         DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at         DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  created_by         CHAR(36)      NULL,
  archived_at        DATETIME(6)   NULL,
  deleted_at         DATETIME(6)   NULL,
  PRIMARY KEY (id),
  KEY ix_req_building (building_id),
  CONSTRAINT fk_req_org FOREIGN KEY (org_id) REFERENCES organizations(id),
  CONSTRAINT fk_req_building FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE SET NULL,
  CONSTRAINT fk_req_floor FOREIGN KEY (preferred_floor_id) REFERENCES floors(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
