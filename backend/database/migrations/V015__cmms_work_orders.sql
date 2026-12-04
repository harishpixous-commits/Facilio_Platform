-- ============================================================================
-- Facilio | V015 - Connected CMMS: work orders (Phase 1, milestone 1)
--
-- Extends maintenance_tasks into a full work order: request source and
-- requester, team, SLA response and resolution targets, hold, verification,
-- requester rating. Adds maintenance teams, SLA policies by priority,
-- checklists and labour time on each work order.
-- ============================================================================

ALTER TABLE maintenance_tasks
  ADD COLUMN title             VARCHAR(200) NULL AFTER task_no,
  ADD COLUMN category          VARCHAR(40)  NULL AFTER maintenance_type,
  ADD COLUMN source            VARCHAR(20)  NOT NULL DEFAULT 'manual' AFTER category,
  ADD COLUMN requester_name    VARCHAR(120) NULL AFTER source,
  ADD COLUMN requester_email   VARCHAR(160) NULL AFTER requester_name,
  ADD COLUMN requester_phone   VARCHAR(30)  NULL AFTER requester_email,
  ADD COLUMN team_id           CHAR(36)     NULL AFTER assigned_to,
  ADD COLUMN sla_policy_id     CHAR(36)     NULL AFTER sla_due_at,
  ADD COLUMN response_due_at   DATETIME(6)  NULL AFTER sla_policy_id,
  ADD COLUMN responded_at      DATETIME(6)  NULL AFTER response_due_at,
  ADD COLUMN on_hold_reason    VARCHAR(240) NULL AFTER responded_at,
  ADD COLUMN verified_at       DATETIME(6)  NULL AFTER completed_at,
  ADD COLUMN verified_by       CHAR(36)     NULL AFTER verified_at,
  ADD COLUMN rating            TINYINT      NULL AFTER verified_by,
  ADD COLUMN labour_cost       DECIMAL(12,2) NOT NULL DEFAULT 0 AFTER actual_cost;

ALTER TABLE maintenance_tasks DROP CHECK ck_tasks_status;
ALTER TABLE maintenance_tasks ADD CONSTRAINT ck_tasks_status CHECK (status IN
  ('open','scheduled','assigned','in_progress','on_hold','overdue','awaiting_approval',
   'completed','verified','under_amc','cancelled'));
ALTER TABLE maintenance_tasks ADD CONSTRAINT ck_tasks_source CHECK (source IN
  ('manual','portal','email','whatsapp','phone','qr','pm','inspection','ai','api'));
ALTER TABLE maintenance_tasks ADD CONSTRAINT ck_tasks_rating CHECK (rating IS NULL OR rating BETWEEN 1 AND 5);
CREATE INDEX ix_tasks_org_status_due ON maintenance_tasks (org_id, status, due_date);
CREATE INDEX ix_tasks_org_assignee ON maintenance_tasks (org_id, assigned_to, status);

CREATE TABLE IF NOT EXISTS maintenance_teams (
  id          CHAR(36)     NOT NULL,
  org_id      CHAR(36)     NOT NULL,
  name        VARCHAR(80)  NOT NULL,
  description VARCHAR(240) NULL,
  active      TINYINT(1)   NOT NULL DEFAULT 1,
  created_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_teams_name (org_id, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS maintenance_team_members (
  id         CHAR(36)    NOT NULL,
  org_id     CHAR(36)    NOT NULL,
  team_id    CHAR(36)    NOT NULL,
  user_id    CHAR(36)    NOT NULL,
  is_lead    TINYINT(1)  NOT NULL DEFAULT 0,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_team_member (team_id, user_id),
  KEY ix_team_members_user (org_id, user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sla_policies (
  id                 CHAR(36)    NOT NULL,
  org_id             CHAR(36)    NOT NULL,
  name               VARCHAR(80) NOT NULL,
  priority           VARCHAR(10) NOT NULL,
  response_minutes   INT         NOT NULL,
  resolution_minutes INT         NOT NULL,
  active             TINYINT(1)  NOT NULL DEFAULT 1,
  created_at         DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at         DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  KEY ix_sla_priority (org_id, priority, active),
  CONSTRAINT ck_sla_priority CHECK (priority IN ('low','medium','high','critical')),
  CONSTRAINT ck_sla_minutes CHECK (response_minutes > 0 AND resolution_minutes >= response_minutes)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS work_order_checklist_items (
  id         CHAR(36)     NOT NULL,
  org_id     CHAR(36)     NOT NULL,
  task_id    CHAR(36)     NOT NULL,
  sort_order INT          NOT NULL DEFAULT 0,
  title      VARCHAR(240) NOT NULL,
  required   TINYINT(1)   NOT NULL DEFAULT 0,
  done       TINYINT(1)   NOT NULL DEFAULT 0,
  done_by    CHAR(36)     NULL,
  done_at    DATETIME(6)  NULL,
  remark     VARCHAR(400) NULL,
  created_at DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  KEY ix_checklist_task (org_id, task_id, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS work_order_labour (
  id          CHAR(36)      NOT NULL,
  org_id      CHAR(36)      NOT NULL,
  task_id     CHAR(36)      NOT NULL,
  user_id     CHAR(36)      NOT NULL,
  started_at  DATETIME(6)   NOT NULL,
  ended_at    DATETIME(6)   NULL,
  minutes     INT           NOT NULL DEFAULT 0,
  hourly_rate DECIMAL(10,2) NOT NULL DEFAULT 0,
  cost        DECIMAL(12,2) NOT NULL DEFAULT 0,
  note        VARCHAR(400)  NULL,
  created_at  DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  KEY ix_labour_task (org_id, task_id),
  KEY ix_labour_user (org_id, user_id, started_at),
  CONSTRAINT ck_labour_minutes CHECK (minutes >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Default SLA policies for every existing organisation (editable in the admin panel).
INSERT INTO sla_policies (id, org_id, name, priority, response_minutes, resolution_minutes)
SELECT UUID(), o.id, p.name, p.priority, p.response_minutes, p.resolution_minutes
FROM organizations o
CROSS JOIN (
  SELECT 'Critical' AS name, 'critical' AS priority, 30 AS response_minutes, 240 AS resolution_minutes
  UNION ALL SELECT 'High', 'high', 60, 480
  UNION ALL SELECT 'Medium', 'medium', 240, 1440
  UNION ALL SELECT 'Low', 'low', 480, 4320
) p
WHERE NOT EXISTS (SELECT 1 FROM sla_policies s WHERE s.org_id = o.id AND s.priority = p.priority);

-- Settings > Maintenance setup (teams, SLA policies): Owner and Admin edit, Facility Manager views.
INSERT IGNORE INTO permissions (id, org_id, module, action, perm_key, label) VALUES
  ('0bbf84f6-13fc-575e-9d23-134526d08c86', '11111111-1111-4111-8111-111111111111', 'settings_cmms', 'view', 'settings_cmms.view', 'Settings: Maintenance setup - view'),
  ('36c70160-a6c0-52b4-84cf-86f91af54cc5', '11111111-1111-4111-8111-111111111111', 'settings_cmms', 'edit', 'settings_cmms.edit', 'Settings: Maintenance setup - edit');

INSERT IGNORE INTO role_permissions (id, org_id, role_id, permission_id, scope_rule) VALUES
  ('0a29d2cd-566e-539f-bcc6-5ce608c19111', '11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-0000000003e8', '0bbf84f6-13fc-575e-9d23-134526d08c86', 'all'),
  ('b513ebbf-a3b9-53c8-b88d-5a75059894cf', '11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-0000000003e8', '36c70160-a6c0-52b4-84cf-86f91af54cc5', 'all'),
  ('3ae6118f-64b1-56c6-8530-b8d01d23b998', '11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-0000000003e9', '0bbf84f6-13fc-575e-9d23-134526d08c86', 'all'),
  ('d2d78024-6252-5e02-8b35-08bfe584958d', '11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-0000000003e9', '36c70160-a6c0-52b4-84cf-86f91af54cc5', 'all'),
  ('f6ed1537-e20e-52a0-b200-ae3c33411c55', '11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-0000000003ea', '0bbf84f6-13fc-575e-9d23-134526d08c86', 'all');
