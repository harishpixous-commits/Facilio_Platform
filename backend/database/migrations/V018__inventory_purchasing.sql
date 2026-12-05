-- ============================================================================
-- Facilio | V018 - Inventory and purchasing (Phase 1, milestone E)
--
-- stores, inventory_items, item_stock (per store), stock_movements (ledger),
-- work_order_parts (reserve, issue, return; cost goes to the work order),
-- purchase requests (approval) -> purchase orders -> goods receipts, and the
-- inventory.reorder job.
-- ============================================================================

CREATE TABLE IF NOT EXISTS stores (
  id          CHAR(36)     NOT NULL,
  org_id      CHAR(36)     NOT NULL,
  building_id CHAR(36)     NULL,
  code        VARCHAR(20)  NOT NULL,
  name        VARCHAR(120) NOT NULL,
  location    VARCHAR(200) NULL,
  active      TINYINT(1)   NOT NULL DEFAULT 1,
  created_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_stores_code (org_id, code),
  CONSTRAINT fk_stores_building FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inventory_items (
  id                  CHAR(36)      NOT NULL,
  org_id              CHAR(36)      NOT NULL,
  sku                 VARCHAR(40)   NOT NULL,
  name                VARCHAR(160)  NOT NULL,
  category            VARCHAR(60)   NULL,
  unit                VARCHAR(16)   NOT NULL DEFAULT 'pcs',
  description         VARCHAR(1000) NULL,
  -- Weighted average of what was paid; used to cost parts on work orders.
  unit_cost           DECIMAL(12,2) NOT NULL DEFAULT 0,
  reorder_level       DECIMAL(12,2) NOT NULL DEFAULT 0,
  reorder_qty         DECIMAL(12,2) NOT NULL DEFAULT 0,
  preferred_vendor_id CHAR(36)      NULL,
  photo_file_id       CHAR(36)      NULL,
  active              TINYINT(1)    NOT NULL DEFAULT 1,
  created_by          CHAR(36)      NULL,
  created_at          DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at          DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  deleted_at          DATETIME(6)   NULL,
  archived_at         DATETIME(6)   NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_items_sku (org_id, sku),
  KEY ix_items_name (org_id, name),
  CONSTRAINT fk_items_vendor FOREIGN KEY (preferred_vendor_id) REFERENCES vendors(id) ON DELETE SET NULL,
  CONSTRAINT ck_items_numbers CHECK (unit_cost >= 0 AND reorder_level >= 0 AND reorder_qty >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS item_stock (
  id         CHAR(36)      NOT NULL,
  org_id     CHAR(36)      NOT NULL,
  store_id   CHAR(36)      NOT NULL,
  item_id    CHAR(36)      NOT NULL,
  on_hand    DECIMAL(12,2) NOT NULL DEFAULT 0,
  reserved   DECIMAL(12,2) NOT NULL DEFAULT 0,
  bin        VARCHAR(40)   NULL,
  updated_at DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_item_stock (store_id, item_id),
  KEY ix_item_stock_item (org_id, item_id),
  CONSTRAINT fk_stock_store FOREIGN KEY (store_id) REFERENCES stores(id),
  CONSTRAINT fk_stock_item FOREIGN KEY (item_id) REFERENCES inventory_items(id),
  -- Stock can never go below zero, and reservations never exceed what is on hand.
  CONSTRAINT ck_stock_levels CHECK (on_hand >= 0 AND reserved >= 0 AND reserved <= on_hand)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stock_movements (
  id         CHAR(36)      NOT NULL,
  org_id     CHAR(36)      NOT NULL,
  item_id    CHAR(36)      NOT NULL,
  store_id   CHAR(36)      NOT NULL,
  kind       VARCHAR(16)   NOT NULL,
  -- Signed change of on-hand stock (reservations change 'reserved' only and have quantity 0 here).
  quantity   DECIMAL(12,2) NOT NULL,
  unit_cost  DECIMAL(12,2) NOT NULL DEFAULT 0,
  balance    DECIMAL(12,2) NOT NULL,
  task_id    CHAR(36)      NULL,
  po_id      CHAR(36)      NULL,
  note       VARCHAR(400)  NULL,
  by_user    CHAR(36)      NULL,
  created_at DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  KEY ix_movements_item (org_id, item_id, created_at),
  KEY ix_movements_task (task_id),
  CONSTRAINT ck_movements_kind CHECK (kind IN ('receipt','issue','return','adjustment','transfer_out','transfer_in','opening'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS work_order_parts (
  id            CHAR(36)      NOT NULL,
  org_id        CHAR(36)      NOT NULL,
  task_id       CHAR(36)      NOT NULL,
  item_id       CHAR(36)      NOT NULL,
  store_id      CHAR(36)      NOT NULL,
  quantity      DECIMAL(12,2) NOT NULL,
  issued_qty    DECIMAL(12,2) NOT NULL DEFAULT 0,
  returned_qty  DECIMAL(12,2) NOT NULL DEFAULT 0,
  unit_cost     DECIMAL(12,2) NOT NULL DEFAULT 0,
  status        VARCHAR(12)   NOT NULL DEFAULT 'reserved',
  created_by    CHAR(36)      NULL,
  created_at    DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at    DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  KEY ix_wo_parts_task (org_id, task_id),
  CONSTRAINT fk_wo_parts_item FOREIGN KEY (item_id) REFERENCES inventory_items(id),
  CONSTRAINT fk_wo_parts_store FOREIGN KEY (store_id) REFERENCES stores(id),
  CONSTRAINT ck_wo_parts_status CHECK (status IN ('reserved','issued','returned','cancelled')),
  CONSTRAINT ck_wo_parts_qty CHECK (quantity > 0 AND issued_qty >= 0 AND returned_qty >= 0 AND returned_qty <= issued_qty)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE maintenance_tasks ADD COLUMN parts_cost DECIMAL(12,2) NOT NULL DEFAULT 0 AFTER labour_cost;

CREATE TABLE IF NOT EXISTS purchase_requests (
  id                  CHAR(36)      NOT NULL,
  org_id              CHAR(36)      NOT NULL,
  pr_no               VARCHAR(24)   NOT NULL,
  building_id         CHAR(36)      NULL,
  store_id            CHAR(36)      NULL,
  task_id             CHAR(36)      NULL,
  status              VARCHAR(12)   NOT NULL DEFAULT 'draft',
  source              VARCHAR(10)   NOT NULL DEFAULT 'manual',
  needed_by           DATE          NULL,
  reason              VARCHAR(1000) NULL,
  total_estimate      DECIMAL(14,2) NOT NULL DEFAULT 0,
  approval_request_id CHAR(36)      NULL,
  decided_note        VARCHAR(400)  NULL,
  requested_by        CHAR(36)      NULL,
  created_at          DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at          DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_pr_no (org_id, pr_no),
  KEY ix_pr_status (org_id, status),
  CONSTRAINT ck_pr_status CHECK (status IN ('draft','submitted','approved','rejected','ordered','cancelled')),
  CONSTRAINT ck_pr_source CHECK (source IN ('manual','reorder','work_order'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS purchase_request_lines (
  id            CHAR(36)      NOT NULL,
  org_id        CHAR(36)      NOT NULL,
  pr_id         CHAR(36)      NOT NULL,
  item_id       CHAR(36)      NULL,
  description   VARCHAR(240)  NOT NULL,
  quantity      DECIMAL(12,2) NOT NULL,
  unit          VARCHAR(16)   NOT NULL DEFAULT 'pcs',
  est_unit_cost DECIMAL(12,2) NOT NULL DEFAULT 0,
  sort_order    INT           NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY ix_pr_lines (pr_id),
  CONSTRAINT fk_pr_lines_pr FOREIGN KEY (pr_id) REFERENCES purchase_requests(id) ON DELETE CASCADE,
  CONSTRAINT ck_pr_lines CHECK (quantity > 0 AND est_unit_cost >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS purchase_orders (
  id            CHAR(36)      NOT NULL,
  org_id        CHAR(36)      NOT NULL,
  po_no         VARCHAR(24)   NOT NULL,
  vendor_id     CHAR(36)      NOT NULL,
  store_id      CHAR(36)      NOT NULL,
  pr_id         CHAR(36)      NULL,
  status        VARCHAR(20)   NOT NULL DEFAULT 'draft',
  order_date    DATE          NULL,
  expected_date DATE          NULL,
  tax_percent   DECIMAL(5,2)  NOT NULL DEFAULT 18,
  subtotal      DECIMAL(14,2) NOT NULL DEFAULT 0,
  tax_amount    DECIMAL(14,2) NOT NULL DEFAULT 0,
  total         DECIMAL(14,2) NOT NULL DEFAULT 0,
  notes         VARCHAR(1000) NULL,
  sent_at       DATETIME(6)   NULL,
  created_by    CHAR(36)      NULL,
  created_at    DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at    DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_po_no (org_id, po_no),
  KEY ix_po_status (org_id, status),
  CONSTRAINT fk_po_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id),
  CONSTRAINT fk_po_store FOREIGN KEY (store_id) REFERENCES stores(id),
  CONSTRAINT ck_po_status CHECK (status IN ('draft','sent','partially_received','received','cancelled')),
  CONSTRAINT ck_po_tax CHECK (tax_percent BETWEEN 0 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS purchase_order_lines (
  id           CHAR(36)      NOT NULL,
  org_id       CHAR(36)      NOT NULL,
  po_id        CHAR(36)      NOT NULL,
  item_id      CHAR(36)      NULL,
  description  VARCHAR(240)  NOT NULL,
  quantity     DECIMAL(12,2) NOT NULL,
  unit         VARCHAR(16)   NOT NULL DEFAULT 'pcs',
  unit_cost    DECIMAL(12,2) NOT NULL DEFAULT 0,
  received_qty DECIMAL(12,2) NOT NULL DEFAULT 0,
  sort_order   INT           NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY ix_po_lines (po_id),
  CONSTRAINT fk_po_lines_po FOREIGN KEY (po_id) REFERENCES purchase_orders(id) ON DELETE CASCADE,
  CONSTRAINT ck_po_lines CHECK (quantity > 0 AND unit_cost >= 0 AND received_qty >= 0 AND received_qty <= quantity)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS goods_receipts (
  id          CHAR(36)     NOT NULL,
  org_id      CHAR(36)     NOT NULL,
  receipt_no  VARCHAR(24)  NOT NULL,
  po_id       CHAR(36)     NOT NULL,
  received_at DATETIME(6)  NOT NULL,
  received_by CHAR(36)     NULL,
  note        VARCHAR(400) NULL,
  invoice_file_id CHAR(36) NULL,
  created_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_grn_no (org_id, receipt_no),
  KEY ix_grn_po (po_id),
  CONSTRAINT fk_grn_po FOREIGN KEY (po_id) REFERENCES purchase_orders(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS goods_receipt_lines (
  id         CHAR(36)      NOT NULL,
  org_id     CHAR(36)      NOT NULL,
  receipt_id CHAR(36)      NOT NULL,
  po_line_id CHAR(36)      NOT NULL,
  quantity   DECIMAL(12,2) NOT NULL,
  PRIMARY KEY (id),
  KEY ix_grn_lines (receipt_id),
  CONSTRAINT fk_grn_lines_grn FOREIGN KEY (receipt_id) REFERENCES goods_receipts(id) ON DELETE CASCADE,
  CONSTRAINT ck_grn_lines CHECK (quantity > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Purchase requests above a threshold need approval (editable in Settings > Approval workflow).
ALTER TABLE approval_rules DROP CHECK ck_ar_type;
ALTER TABLE approval_rules ADD CONSTRAINT ck_ar_type CHECK (rule_type IN
  ('quotation_discount','maintenance_expense','refund','space_reallocation','purchase_request'));
INSERT INTO approval_rules (id, org_id, rule_type, threshold_value, building_id, approver_role_id, enabled)
SELECT UUID(), o.id, 'purchase_request', 25000, NULL, '00000000-0000-0000-0000-0000000003e9', 1
FROM organizations o
WHERE NOT EXISTS (SELECT 1 FROM approval_rules r WHERE r.org_id = o.id AND r.rule_type = 'purchase_request');

INSERT IGNORE INTO job_schedules (job_key, name, description, daily_at, interval_minutes) VALUES
  ('inventory.reorder', 'Reorder check',
   'Drafts a purchase request for items at or below their reorder level and tells the inventory managers.', '04:00', NULL);

-- Inventory permissions. Owner and Admin: everything. Facility Manager: run the stores and buy.
-- Accountant: view and approve. Technician: view (to pick parts for their work orders).
INSERT IGNORE INTO permissions (id, org_id, module, action, perm_key, label) VALUES
  ('5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0201', '11111111-1111-4111-8111-111111111111', 'inventory', 'view',    'inventory.view',    'Inventory - view'),
  ('5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0202', '11111111-1111-4111-8111-111111111111', 'inventory', 'create',  'inventory.create',  'Inventory - create'),
  ('5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0203', '11111111-1111-4111-8111-111111111111', 'inventory', 'edit',    'inventory.edit',    'Inventory - edit'),
  ('5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0204', '11111111-1111-4111-8111-111111111111', 'inventory', 'approve', 'inventory.approve', 'Inventory - approve purchases'),
  ('5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0205', '11111111-1111-4111-8111-111111111111', 'inventory', 'delete',  'inventory.delete',  'Inventory - delete'),
  ('5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0206', '11111111-1111-4111-8111-111111111111', 'inventory', 'export',  'inventory.export',  'Inventory - export');

INSERT IGNORE INTO role_permissions (id, org_id, role_id, permission_id, scope_rule)
SELECT UUID(), '11111111-1111-4111-8111-111111111111', g.role_id, p.id, 'all'
FROM permissions p
JOIN (
  SELECT '00000000-0000-0000-0000-0000000003e8' AS role_id, 'view' AS action UNION ALL SELECT '00000000-0000-0000-0000-0000000003e8', 'create'
  UNION ALL SELECT '00000000-0000-0000-0000-0000000003e8', 'edit' UNION ALL SELECT '00000000-0000-0000-0000-0000000003e8', 'approve'
  UNION ALL SELECT '00000000-0000-0000-0000-0000000003e8', 'delete' UNION ALL SELECT '00000000-0000-0000-0000-0000000003e8', 'export'
  UNION ALL SELECT '00000000-0000-0000-0000-0000000003e9', 'view' UNION ALL SELECT '00000000-0000-0000-0000-0000000003e9', 'create'
  UNION ALL SELECT '00000000-0000-0000-0000-0000000003e9', 'edit' UNION ALL SELECT '00000000-0000-0000-0000-0000000003e9', 'approve'
  UNION ALL SELECT '00000000-0000-0000-0000-0000000003e9', 'delete' UNION ALL SELECT '00000000-0000-0000-0000-0000000003e9', 'export'
  UNION ALL SELECT '00000000-0000-0000-0000-0000000003ea', 'view' UNION ALL SELECT '00000000-0000-0000-0000-0000000003ea', 'create'
  UNION ALL SELECT '00000000-0000-0000-0000-0000000003ea', 'edit' UNION ALL SELECT '00000000-0000-0000-0000-0000000003ea', 'export'
  UNION ALL SELECT '00000000-0000-0000-0000-0000000003eb', 'view' UNION ALL SELECT '00000000-0000-0000-0000-0000000003eb', 'approve'
  UNION ALL SELECT '00000000-0000-0000-0000-0000000003eb', 'export'
  UNION ALL SELECT '00000000-0000-0000-0000-0000000003ec', 'view'
) g ON g.action = p.action
WHERE p.module = 'inventory'
  AND NOT EXISTS (SELECT 1 FROM role_permissions x WHERE x.role_id = g.role_id AND x.permission_id = p.id);

-- Demo organisation only (like V009): two stores and a few common spares with opening
-- stock, so the demo accounts can try parts on work orders and the reorder check.
INSERT IGNORE INTO stores (id, org_id, building_id, code, name, location, active)
SELECT s.id, o.id, b.id, s.code, s.name, s.location, 1
FROM organizations o
JOIN (SELECT '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0301' AS id, 'MAIN' AS code, 'Main store' AS name, 'Basement B1, room 4' AS location, 'ae1bfe9a-ab46-537f-abdc-36c1e90f8872' AS building_id
      UNION ALL SELECT '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0302', 'TP', 'Tech Park store', 'Ground floor, service corridor', 'd017fc92-521e-5e22-96e4-2c50a33fa076') s
LEFT JOIN buildings b ON b.id = s.building_id
WHERE o.id = '11111111-1111-4111-8111-111111111111';

INSERT IGNORE INTO inventory_items (id, org_id, sku, name, category, unit, unit_cost, reorder_level, reorder_qty, active)
SELECT i.id, o.id, i.sku, i.name, i.category, i.unit, i.cost, i.lvl, i.qty, 1
FROM organizations o
JOIN (SELECT '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0311' AS id, 'ITM-00001' AS sku, 'AHU pleated filter 24x24' AS name, 'HVAC' AS category, 'pcs' AS unit, 850.00 AS cost, 6 AS lvl, 20 AS qty
      UNION ALL SELECT '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0312', 'ITM-00002', 'V-belt B-52', 'HVAC', 'pcs', 420.00, 4, 10
      UNION ALL SELECT '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0313', 'ITM-00003', 'Refrigerant R-410A', 'HVAC', 'kg', 1150.00, 5, 10
      UNION ALL SELECT '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0314', 'ITM-00004', 'LED tube 18W', 'Electrical', 'pcs', 260.00, 20, 50
      UNION ALL SELECT '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0315', 'ITM-00005', 'Contactor 32A 3-pole', 'Electrical', 'pcs', 1890.00, 2, 4
      UNION ALL SELECT '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0316', 'ITM-00006', 'MCB 16A single pole', 'Electrical', 'pcs', 310.00, 10, 25
      UNION ALL SELECT '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0317', 'ITM-00007', 'Bearing grease (lithium)', 'Mechanical', 'can', 540.00, 3, 6
      UNION ALL SELECT '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0318', 'ITM-00008', 'Pipe insulation 25mm', 'Plumbing', 'm', 95.00, 0, 0) i
WHERE o.id = '11111111-1111-4111-8111-111111111111';

-- Opening stock goes through the ledger like any other movement.
INSERT IGNORE INTO item_stock (id, org_id, store_id, item_id, on_hand, reserved, bin)
SELECT UUID(), '11111111-1111-4111-8111-111111111111', st.store_id, st.item_id, st.qty, 0, st.bin
FROM (SELECT '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0301' AS store_id, '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0311' AS item_id, 14 AS qty, 'A1' AS bin
      UNION ALL SELECT '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0301', '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0312', 3, 'A2'
      UNION ALL SELECT '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0301', '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0313', 12, 'C1'
      UNION ALL SELECT '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0301', '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0314', 64, 'E1'
      UNION ALL SELECT '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0301', '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0315', 2, 'E2'
      UNION ALL SELECT '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0301', '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0316', 30, 'E3'
      UNION ALL SELECT '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0301', '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0317', 5, 'M1'
      UNION ALL SELECT '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0302', '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0311', 6, 'R1'
      UNION ALL SELECT '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0302', '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0314', 20, 'R2'
      UNION ALL SELECT '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0302', '5b0c3a52-7f1e-5d1e-9a51-0c1f1e1a0318', 40, 'R3') st
JOIN stores s ON s.id = st.store_id
JOIN inventory_items i ON i.id = st.item_id;

INSERT INTO stock_movements (id, org_id, item_id, store_id, kind, quantity, unit_cost, balance, note, created_at)
SELECT UUID(), s.org_id, s.item_id, s.store_id, 'opening', s.on_hand, i.unit_cost, s.on_hand, 'Opening stock', UTC_TIMESTAMP(6)
FROM item_stock s JOIN inventory_items i ON i.id = s.item_id
WHERE s.org_id = '11111111-1111-4111-8111-111111111111' AND s.on_hand > 0
  AND NOT EXISTS (SELECT 1 FROM stock_movements m WHERE m.item_id = s.item_id AND m.store_id = s.store_id);
