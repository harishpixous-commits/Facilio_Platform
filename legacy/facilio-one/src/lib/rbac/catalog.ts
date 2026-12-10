/**
 * RBAC + module catalog. This is the single source of truth that the seed
 * writes into the database. Permissions and module definitions for FUTURE
 * phases are seeded now (so roles and navigation are complete and custom roles
 * work day one); their tables and workflows are added in their own phases.
 */

export type ResourceDef = {
  actions: string[];
  phase: number;
  label: string;
};

// resource -> its actions, phase and label
export const RESOURCES: Record<string, ResourceDef> = {
  // ---- Phase 1 (functional now) ----
  property: { actions: ["create", "read", "update", "delete", "configure"], phase: 1, label: "Property" },
  module: { actions: ["configure"], phase: 1, label: "Modules" },
  config: { actions: ["read", "update"], phase: 1, label: "Configuration" },
  branding: { actions: ["update"], phase: 1, label: "Branding" },
  building: { actions: ["create", "read", "update", "delete"], phase: 1, label: "Building" },
  floor: { actions: ["create", "read", "update", "delete"], phase: 1, label: "Floor" },
  zone: { actions: ["create", "read", "update", "delete"], phase: 1, label: "Zone" },
  space: { actions: ["create", "read", "update", "delete", "publish"], phase: 1, label: "Space" },
  availability: { actions: ["read"], phase: 1, label: "Availability" },
  hold: { actions: ["create", "release"], phase: 1, label: "Hold" },
  allocation: { actions: ["create", "read", "update"], phase: 1, label: "Allocation" },
  rate_card: { actions: ["create", "read", "update", "delete", "publish"], phase: 1, label: "Rate card" },
  application: { actions: ["create", "read", "update", "approve", "assign"], phase: 1, label: "Application" },
  document: { actions: ["create", "read", "review", "delete"], phase: 1, label: "Document" },
  tenant_company: { actions: ["create", "read", "update", "delete"], phase: 1, label: "Tenant company" },
  company_directory: { actions: ["read"], phase: 1, label: "Companies directory" },
  user: { actions: ["create", "read", "update", "invite", "delete"], phase: 1, label: "User" },
  role: { actions: ["create", "read", "update", "delete"], phase: 1, label: "Role" },
  audit: { actions: ["read"], phase: 1, label: "Audit log" },
  viewer3d: { actions: ["read"], phase: 1, label: "3D/2D inventory viewer" },

  // ---- Phase 2 (seeded now, wired later) ----
  contract: { actions: ["create", "read", "update", "sign"], phase: 2, label: "Contract" },
  invoice: { actions: ["create", "read", "update", "void", "export"], phase: 2, label: "Invoice" },
  payment: { actions: ["read", "refund", "configure"], phase: 2, label: "Payment" },
  parking: { actions: ["create", "read", "update", "allocate", "release"], phase: 2, label: "Parking" },

  // ---- Phase 3 ----
  asset: { actions: ["create", "read", "update", "delete", "transfer"], phase: 3, label: "Asset" },
  pm_plan: { actions: ["create", "read", "update"], phase: 3, label: "Preventive maintenance" },
  work_order: { actions: ["create", "read", "update", "assign", "close"], phase: 3, label: "Work order" },
  ticket: { actions: ["create", "read", "update", "assign", "close"], phase: 3, label: "Helpdesk ticket" },
  staff: { actions: ["create", "read", "update", "dispatch"], phase: 3, label: "Staff" },
  vendor: { actions: ["create", "read", "update"], phase: 3, label: "Vendor" },
  cafeteria: { actions: ["create", "read", "update"], phase: 3, label: "Cafeteria" },
  report: { actions: ["read", "export"], phase: 3, label: "Report" },

  // ---- Phase 4 ----
  visitor: { actions: ["create", "read", "update"], phase: 4, label: "Visitor" },
  automation: { actions: ["create", "read", "update"], phase: 4, label: "Automation" },
  ai: { actions: ["use"], phase: 4, label: "AI intelligence" },
};

export type PermissionRow = { resource: string; action: string; phase: number; label: string };

export function allPermissions(): PermissionRow[] {
  const rows: PermissionRow[] = [];
  for (const [resource, def] of Object.entries(RESOURCES)) {
    for (const action of def.actions) {
      rows.push({ resource, action, phase: def.phase, label: `${def.label}: ${action}` });
    }
  }
  return rows;
}

/** A grant is `resource:action`, `resource:*`, or `*` (everything). */
export type Grant = string;

export type RoleDef = {
  key: string;
  name: string;
  portal: "PLATFORM" | "OPERATOR" | "TENANT" | "FIELD";
  isSystem: true;
  description: string;
  grants: Grant[];
};

// Convenience grant bundles
const OPERATOR_INVENTORY: Grant[] = [
  "property:read",
  "building:*",
  "floor:*",
  "zone:*",
  "space:*",
  "availability:read",
  "hold:*",
  "allocation:*",
  "viewer3d:read",
];

export const ROLES: RoleDef[] = [
  {
    key: "platform_super_admin",
    name: "Platform super admin",
    portal: "PLATFORM",
    isSystem: true,
    description: "Full access across the platform and all operator organisations.",
    grants: ["*"],
  },
  {
    key: "operator_admin",
    name: "Operator admin",
    portal: "OPERATOR",
    isSystem: true,
    description: "Full access within the operator organisation.",
    grants: [
      "property:*", "module:*", "config:*", "branding:*",
      ...OPERATOR_INVENTORY,
      "rate_card:*", "application:*", "document:*",
      "tenant_company:*", "company_directory:read",
      "user:*", "role:*", "audit:read",
      "contract:*", "invoice:*", "payment:*", "parking:*",
      "asset:*", "pm_plan:*", "work_order:*", "ticket:*",
      "staff:*", "vendor:*", "cafeteria:*", "report:*",
      "visitor:*", "automation:*", "ai:use",
    ],
  },
  {
    key: "property_manager",
    name: "Property manager",
    portal: "OPERATOR",
    isSystem: true,
    description: "Operate assigned properties: inventory, availability, applications.",
    grants: [
      "property:read", "property:update", "config:read",
      ...OPERATOR_INVENTORY,
      "rate_card:read", "application:read", "application:update", "application:assign",
      "document:read", "document:review", "company_directory:read", "audit:read",
      "parking:read", "asset:read", "work_order:read", "ticket:read", "report:read",
    ],
  },
  {
    key: "leasing_officer",
    name: "Leasing officer",
    portal: "OPERATOR",
    isSystem: true,
    description: "Manage applications, holds and document review through to approval.",
    grants: [
      "property:read", "space:read", "availability:read", "viewer3d:read",
      "hold:create", "hold:release",
      "application:create", "application:read", "application:update", "application:approve", "application:assign",
      "document:read", "document:review", "rate_card:read",
      "tenant_company:read", "company_directory:read", "allocation:read",
    ],
  },
  {
    key: "finance_officer",
    name: "Finance officer",
    portal: "OPERATOR",
    isSystem: true,
    description: "Own rate cards and commercial review; billing (later phases).",
    grants: [
      "property:read", "rate_card:*", "application:read",
      "company_directory:read", "audit:read", "allocation:read",
      "invoice:*", "payment:*", "report:read",
    ],
  },
  {
    key: "parking_manager",
    name: "Parking manager",
    portal: "OPERATOR",
    isSystem: true,
    description: "Parking zones, slots and allocations (Phase 2).",
    grants: ["property:read", "parking:*", "viewer3d:read", "company_directory:read"],
  },
  {
    key: "asset_manager",
    name: "Asset manager",
    portal: "OPERATOR",
    isSystem: true,
    description: "Asset registry and preventive maintenance (Phase 3).",
    grants: ["property:read", "asset:*", "pm_plan:*", "work_order:*", "report:read"],
  },
  {
    key: "helpdesk_manager",
    name: "Helpdesk manager",
    portal: "OPERATOR",
    isSystem: true,
    description: "Service requests and facility operations (Phase 3).",
    grants: ["property:read", "ticket:*", "work_order:*", "report:read"],
  },
  {
    key: "report_viewer",
    name: "Report viewer",
    portal: "OPERATOR",
    isSystem: true,
    description: "Read-only dashboards and reports.",
    grants: [
      "property:read", "space:read", "availability:read", "company_directory:read",
      "report:read", "report:export", "viewer3d:read",
    ],
  },

  // ---- Tenant portal ----
  {
    key: "tenant_owner",
    name: "Company owner",
    portal: "TENANT",
    isSystem: true,
    description: "Full control of the tenant company account.",
    grants: [
      "tenant_company:read", "tenant_company:update",
      "user:invite", "user:read", "user:update", "role:read",
      "space:read", "allocation:read", "viewer3d:read",
      "document:read", "document:create",
      "application:create", "application:read",
      "invoice:read", "payment:read", "parking:read",
    ],
  },
  {
    key: "tenant_admin",
    name: "Tenant admin",
    portal: "TENANT",
    isSystem: true,
    description: "Administer users, spaces, documents and requests.",
    grants: [
      "tenant_company:read", "tenant_company:update",
      "user:invite", "user:read", "user:update", "role:read",
      "space:read", "allocation:read", "viewer3d:read",
      "document:read", "document:create",
      "application:create", "application:read",
      "invoice:read", "parking:read",
    ],
  },
  {
    key: "tenant_finance_manager",
    name: "Finance manager",
    portal: "TENANT",
    isSystem: true,
    description: "Invoices and payments for the tenant company (Phase 2).",
    grants: ["tenant_company:read", "document:read", "invoice:read", "payment:read"],
  },
  {
    key: "tenant_facilities_manager",
    name: "Facilities manager",
    portal: "TENANT",
    isSystem: true,
    description: "Raise and track service requests (Phase 3).",
    grants: ["tenant_company:read", "space:read", "allocation:read", "ticket:create", "ticket:read", "asset:read"],
  },
  {
    key: "tenant_parking_coordinator",
    name: "Parking coordinator",
    portal: "TENANT",
    isSystem: true,
    description: "Manage the company's parking allocation (Phase 2).",
    grants: ["tenant_company:read", "parking:read", "viewer3d:read"],
  },
  {
    key: "tenant_viewer",
    name: "Read-only viewer",
    portal: "TENANT",
    isSystem: true,
    description: "Read-only access to the tenant company account.",
    grants: ["tenant_company:read", "space:read", "allocation:read", "document:read", "viewer3d:read"],
  },

  // ---- Field portal (Phase 3) ----
  {
    key: "technician",
    name: "Technician",
    portal: "FIELD",
    isSystem: true,
    description: "Assigned work orders and checklists (Phase 3).",
    grants: ["work_order:read", "work_order:update", "asset:read"],
  },
  {
    key: "security_guard",
    name: "Security guard",
    portal: "FIELD",
    isSystem: true,
    description: "Visitor and incident logging (Phase 3/4).",
    grants: ["visitor:read", "visitor:create", "ticket:read"],
  },
];

// ---- Module catalog (drives navigation visibility) ----
export type ModuleDef = {
  key: string;
  name: string;
  category: string;
  phase: number;
  description: string;
};

export const MODULES: ModuleDef[] = [
  { key: "overview", name: "Overview", category: "core", phase: 1, description: "Operational dashboard." },
  { key: "properties", name: "Properties", category: "core", phase: 1, description: "Property setup & configuration." },
  { key: "spaces", name: "Spaces", category: "core", phase: 1, description: "Spatial inventory & availability." },
  { key: "viewer3d", name: "3D / 2D viewer", category: "core", phase: 1, description: "Visual inventory." },
  { key: "leasing", name: "Leasing", category: "commercial", phase: 1, description: "Applications & onboarding." },
  { key: "rate_cards", name: "Rate cards", category: "commercial", phase: 1, description: "Versioned pricing." },
  { key: "companies", name: "Companies", category: "commercial", phase: 1, description: "Registered tenant companies." },
  { key: "settings", name: "Settings", category: "core", phase: 1, description: "Organisation & platform configuration." },

  { key: "contracts", name: "Contracts", category: "commercial", phase: 2, description: "Lease contracts & e-sign." },
  { key: "billing", name: "Billing", category: "commercial", phase: 2, description: "Invoices, payments, reconciliation." },
  { key: "parking", name: "Parking", category: "operations", phase: 2, description: "Parking map & bulk booking." },

  { key: "assets", name: "Assets", category: "operations", phase: 3, description: "Asset registry & lifecycle." },
  { key: "maintenance", name: "Maintenance", category: "operations", phase: 3, description: "Preventive & corrective maintenance." },
  { key: "helpdesk", name: "Helpdesk", category: "operations", phase: 3, description: "Service requests & SLAs." },
  { key: "staff_vendors", name: "Staff & vendors", category: "operations", phase: 3, description: "Workforce & vendor dispatch." },
  { key: "cafeteria", name: "Cafeteria", category: "operations", phase: 3, description: "Stalls as leasable units." },
  { key: "reports", name: "Reports", category: "intelligence", phase: 3, description: "Analytics & exports." },
  { key: "automation", name: "Automation", category: "intelligence", phase: 4, description: "Rules & workflows builder." },
  { key: "visitors", name: "Visitors", category: "operations", phase: 4, description: "Visitor management." },
  { key: "ai", name: "AI intelligence", category: "intelligence", phase: 4, description: "Provider-neutral AI layer." },
];

/** Modules enabled by default on a new property (Phase 1 core + commercial). */
export const DEFAULT_ENABLED_MODULES = [
  "overview", "properties", "spaces", "viewer3d", "leasing", "rate_cards", "companies", "settings",
];

export function expandGrants(grants: Grant[]): Set<string> {
  const all = allPermissions();
  const set = new Set<string>();
  for (const g of grants) {
    if (g === "*") {
      all.forEach((p) => set.add(`${p.resource}:${p.action}`));
    } else if (g.endsWith(":*")) {
      const resource = g.slice(0, -2);
      all.filter((p) => p.resource === resource).forEach((p) => set.add(`${p.resource}:${p.action}`));
    } else {
      set.add(g);
    }
  }
  return set;
}
