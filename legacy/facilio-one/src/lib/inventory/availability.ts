import {
  NON_AVAILABLE_LIFECYCLE,
  type AvailabilityState,
  type SpaceLifecycle,
  type VisualStatus,
} from "@/lib/enums";

/**
 * Inventory area & availability rules. Authoritative behaviour (from the plan):
 *
 *  - Lifecycle status (draft/available/blocked/maintenance/decommissioned/
 *    archived) is SEPARATE from derived availability. Non-`available` lifecycle
 *    spaces are excluded from availability *by lifecycle*, and contribute ZERO
 *    available area to their parent.
 *  - A space is either a CONTAINER (has child spaces) or a LEAF (allocatable).
 *    Allocations attach to leaf spaces.
 *  - remainingArea(leaf)      = chargeableArea − Σ active allocations − Σ active holds
 *    remainingArea(container) = unpartitioned + Σ remainingArea(child)
 *    where unpartitioned = chargeableArea − Σ child.chargeableArea.
 *    Each area is counted exactly once — nothing is subtracted at two levels.
 */

export type AllocationLike = {
  allocatedArea: number;
  fromDate: Date;
  toDate: Date | null;
  status: string; // active | ended | cancelled
};

export type HoldLike = {
  reservedArea: number;
  expiresAt: Date;
  status: string; // active | released | expired | converted
};

export type SpaceNode = {
  id: string;
  lifecycle: SpaceLifecycle;
  isLeaf: boolean;
  chargeableArea: number;
  children: SpaceNode[];
  allocations: AllocationLike[];
  holds: HoldLike[];
};

function isActiveAllocation(a: AllocationLike): boolean {
  return a.status === "active";
}
function isEffectiveNow(a: AllocationLike, now: Date): boolean {
  return isActiveAllocation(a) && a.fromDate.getTime() <= now.getTime() && (!a.toDate || a.toDate.getTime() >= now.getTime());
}
function isUpcoming(a: AllocationLike, now: Date): boolean {
  return isActiveAllocation(a) && a.fromDate.getTime() > now.getTime();
}
function isActiveHold(h: HoldLike, now: Date): boolean {
  return h.status === "active" && h.expiresAt.getTime() > now.getTime();
}

export function sumChildrenChargeable(node: SpaceNode): number {
  return node.children.reduce((s, c) => s + c.chargeableArea, 0);
}

/** Physical area of a container not yet carved into child spaces. */
export function unpartitionedArea(node: SpaceNode): number {
  if (node.isLeaf || node.children.length === 0) return node.chargeableArea;
  return Math.max(0, node.chargeableArea - sumChildrenChargeable(node));
}

export function allocatedArea(leaf: SpaceNode, now = new Date()): number {
  return leaf.allocations.filter(isActiveAllocation).reduce((s, a) => s + a.allocatedArea, 0);
}

export function effectiveAllocatedArea(leaf: SpaceNode, now = new Date()): number {
  return leaf.allocations.filter((a) => isEffectiveNow(a, now)).reduce((s, a) => s + a.allocatedArea, 0);
}

export function reservedArea(leaf: SpaceNode, now = new Date()): number {
  return leaf.allocations.filter((a) => isUpcoming(a, now)).reduce((s, a) => s + a.allocatedArea, 0);
}

export function heldArea(leaf: SpaceNode, now = new Date()): number {
  return leaf.holds.filter((h) => isActiveHold(h, now)).reduce((s, h) => s + h.reservedArea, 0);
}

/**
 * Available remaining area. Non-`available` lifecycle => 0 (excluded). For a
 * container, sum of unpartitioned free area plus each child's remaining
 * (recursion naturally excludes blocked/maintenance children -> 0).
 */
export function remainingArea(node: SpaceNode, now = new Date()): number {
  if (NON_AVAILABLE_LIFECYCLE.includes(node.lifecycle)) return 0;

  if (node.isLeaf || node.children.length === 0) {
    const used = allocatedArea(node, now) + heldArea(node, now);
    return Math.max(0, node.chargeableArea - used);
  }

  const childrenRemaining = node.children.reduce((s, c) => s + remainingArea(c, now), 0);
  return unpartitionedArea(node) + childrenRemaining;
}

/** Total leasable area under a node that belongs to `available` lifecycle spaces. */
export function leasableArea(node: SpaceNode): number {
  if (NON_AVAILABLE_LIFECYCLE.includes(node.lifecycle)) return 0;
  if (node.isLeaf || node.children.length === 0) return node.chargeableArea;
  const childLeasable = node.children.reduce((s, c) => s + leasableArea(c), 0);
  return unpartitionedArea(node) + childLeasable;
}

/** Derived availability state (or the lifecycle-driven visual status). */
export function visualStatus(node: SpaceNode, now = new Date()): VisualStatus {
  if (node.lifecycle === "blocked") return "blocked";
  if (node.lifecycle === "under_maintenance") return "under_maintenance";
  if (node.lifecycle === "decommissioned") return "decommissioned";
  if (node.lifecycle === "draft" || node.lifecycle === "archived") return "draft";

  return availabilityState(node, now);
}

export function availabilityState(node: SpaceNode, now = new Date()): AvailabilityState {
  const total = node.isLeaf || node.children.length === 0 ? node.chargeableArea : leasableArea(node);
  const remaining = remainingArea(node, now);

  if (node.isLeaf || node.children.length === 0) {
    const eff = effectiveAllocatedArea(node, now);
    const res = reservedArea(node, now);
    const held = heldArea(node, now);
    if (eff >= total && total > 0) return "fully_allocated";
    if (eff > 0) return "partially_allocated";
    if (res > 0) return "reserved";
    if (held > 0) return "held";
    return "available";
  }

  if (total > 0 && remaining <= 0) return "fully_allocated";
  if (remaining < total) return "partially_allocated";
  return "available";
}

/** Whether a public applicant may see this space in onboarding. */
export function isPubliclyVisible(space: { visibility: string; status: string }): boolean {
  return space.visibility === "published" && space.status === "available";
}

/** Guard used before creating an allocation/hold to prevent overbooking. */
export function canAllocateArea(leaf: SpaceNode, requestedArea: number, now = new Date()): boolean {
  if (leaf.lifecycle !== "available") return false;
  if (requestedArea <= 0) return false;
  return requestedArea <= remainingArea(leaf, now) + 1e-6;
}
