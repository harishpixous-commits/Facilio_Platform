/**
 * Enum-like constants. SQLite has no native enum, so these string unions are the
 * single source of truth, validated with Zod at the app boundary and used for
 * display mapping in the UI.
 */

export const ORG_KINDS = ["PLATFORM", "OPERATOR", "TENANT"] as const;
export type OrgKind = (typeof ORG_KINDS)[number];

export const PORTALS = ["PLATFORM", "OPERATOR", "TENANT", "FIELD"] as const;
export type Portal = (typeof PORTALS)[number];

export const SCOPE_TYPES = [
  "ORG",
  "PROPERTY",
  "BUILDING",
  "FLOOR",
  "ZONE",
] as const;
export type ScopeType = (typeof SCOPE_TYPES)[number];

// --- Space lifecycle (stored on Space.status) — SEPARATE from availability ---
export const SPACE_LIFECYCLE = [
  "draft",
  "available",
  "blocked",
  "under_maintenance",
  "decommissioned",
  "archived",
] as const;
export type SpaceLifecycle = (typeof SPACE_LIFECYCLE)[number];

/** Lifecycle states that make a space (and its area) unavailable to lease. */
export const NON_AVAILABLE_LIFECYCLE: SpaceLifecycle[] = [
  "draft",
  "blocked",
  "under_maintenance",
  "decommissioned",
  "archived",
];

// --- Derived availability (computed only for `available`-lifecycle spaces) ---
export const AVAILABILITY_STATES = [
  "available",
  "partially_allocated",
  "fully_allocated",
  "held",
  "reserved",
] as const;
export type AvailabilityState = (typeof AVAILABILITY_STATES)[number];

/** The unified visual status used by the 3D/2D/list views (lifecycle + availability). */
export type VisualStatus =
  | AvailabilityState
  | "blocked"
  | "under_maintenance"
  | "decommissioned"
  | "draft";

export const VISIBILITY = ["internal", "published"] as const;
export type Visibility = (typeof VISIBILITY)[number];

export const SPACE_TYPE_CATEGORIES = [
  "whole_floor",
  "half_floor",
  "quarter_floor",
  "suite",
  "room",
  "desk",
  "work_area",
  "amenity",
  "parking",
  "custom",
] as const;
export type SpaceTypeCategory = (typeof SPACE_TYPE_CATEGORIES)[number];

// --- Pricing ---
export const CHARGE_TYPES = [
  "rent",
  "deposit",
  "parking",
  "utility",
  "service",
  "one_time",
  "discount",
] as const;
export type ChargeType = (typeof CHARGE_TYPES)[number];

export const RATE_UNITS = [
  "sqft",
  "seat",
  "unit",
  "slot",
  "day",
  "month",
  "year",
  "fixed",
] as const;
export type RateUnit = (typeof RATE_UNITS)[number];

export const RATE_PERIODS = [
  "monthly",
  "daily",
  "yearly",
  "lease",
  "one_time",
] as const;
export type RatePeriod = (typeof RATE_PERIODS)[number];

export const RENTAL_TYPES = ["daily", "monthly", "yearly", "lease"] as const;
export type RentalType = (typeof RENTAL_TYPES)[number];

export const RATE_CARD_SCOPES = [
  "property",
  "building",
  "floor",
  "zone",
  "space_type",
  "parking_zone",
  "tenant_segment",
] as const;
export type RateCardScope = (typeof RATE_CARD_SCOPES)[number];

// --- Application workflow ---
export const APPLICATION_STATUSES = [
  "draft",
  "submitted",
  "document_review",
  "commercial_review",
  "site_visit",
  "approved",
  "rejected",
  "contract_pending",
  "signed",
  "payment_pending",
  "active",
  "expired",
  "cancelled",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** Statuses shown as "open" in the pipeline. */
export const OPEN_APPLICATION_STATUSES: ApplicationStatus[] = [
  "submitted",
  "document_review",
  "commercial_review",
  "site_visit",
];

export const APPLICATION_KINDS = ["new", "expansion", "renewal"] as const;
export type ApplicationKind = (typeof APPLICATION_KINDS)[number];

export const DOC_REVIEW_STATUSES = ["pending", "approved", "rejected"] as const;
export type DocReviewStatus = (typeof DOC_REVIEW_STATUSES)[number];

export const CONFIG_LEVELS = [
  "GLOBAL",
  "PROPERTY_TYPE",
  "INDUSTRY",
  "PROPERTY",
] as const;
export type ConfigLevel = (typeof CONFIG_LEVELS)[number];

// --- Display helpers ---------------------------------------------------------

export const VISUAL_STATUS_META: Record<
  VisualStatus,
  { label: string; color: string; textToken: string; icon: string }
> = {
  available: { label: "Available", color: "#1d6b4f", textToken: "status-available", icon: "check" },
  partially_allocated: { label: "Partially allocated", color: "#c98a1a", textToken: "status-partial", icon: "pie" },
  fully_allocated: { label: "Fully allocated", color: "#475569", textToken: "status-full", icon: "lock" },
  held: { label: "Held", color: "#ed8258", textToken: "status-held", icon: "clock" },
  reserved: { label: "Reserved", color: "#7c5cbf", textToken: "status-reserved", icon: "bookmark" },
  blocked: { label: "Blocked", color: "#c0392b", textToken: "status-blocked", icon: "ban" },
  under_maintenance: { label: "Maintenance", color: "#8a6d3b", textToken: "status-maintenance", icon: "wrench" },
  decommissioned: { label: "Decommissioned", color: "#6b7280", textToken: "status-decommissioned", icon: "archive" },
  draft: { label: "Draft", color: "#94a3b8", textToken: "status-draft", icon: "pencil" },
};

export function titleCase(s: string): string {
  return s
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
