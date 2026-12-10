import { prisma } from "@/lib/prisma";
import type { PermissionResolver } from "@/lib/rbac/permissions";
import type { SpaceLifecycle } from "@/lib/enums";
import {
  availabilityState,
  leasableArea,
  remainingArea,
  visualStatus,
  type SpaceNode,
} from "./availability";

/**
 * All queries are scoped by operatorOrgId (the repository-layer operator-org
 * guard) and, where a permission has property scope, further restricted to the
 * accessible property ids.
 */

export async function accessiblePropertyIds(
  operatorOrgId: string,
  resolver: PermissionResolver,
  perm = "property:read",
): Promise<string[]> {
  const scope = resolver.propertyScope(perm);
  const props = await prisma.property.findMany({
    where: { operatorOrgId, ...(scope === "ALL" ? {} : { id: { in: scope.length ? scope : ["__none__"] } }) },
    select: { id: true },
  });
  return props.map((p) => p.id);
}

type RawSpace = {
  id: string;
  parentSpaceId: string | null;
  status: string;
  isLeaf: boolean;
  chargeableArea: number;
  allocations: { allocatedArea: number; fromDate: Date; toDate: Date | null; status: string }[];
  holds: { reservedArea: number; expiresAt: Date; status: string }[];
};

export function buildForest(spaces: RawSpace[]): SpaceNode[] {
  const nodes = new Map<string, SpaceNode>();
  for (const s of spaces) {
    nodes.set(s.id, {
      id: s.id,
      lifecycle: s.status as SpaceLifecycle,
      isLeaf: s.isLeaf,
      chargeableArea: s.chargeableArea,
      children: [],
      allocations: s.allocations.map((a) => ({ allocatedArea: a.allocatedArea, fromDate: a.fromDate, toDate: a.toDate, status: a.status })),
      holds: s.holds.map((h) => ({ reservedArea: h.reservedArea, expiresAt: h.expiresAt, status: h.status })),
    });
  }
  const roots: SpaceNode[] = [];
  for (const s of spaces) {
    const node = nodes.get(s.id)!;
    if (s.parentSpaceId && nodes.has(s.parentSpaceId)) {
      nodes.get(s.parentSpaceId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

export async function loadSpacesRaw(operatorOrgId: string, propertyIds: string[]): Promise<RawSpace[]> {
  if (!propertyIds.length) return [];
  const spaces = await prisma.space.findMany({
    where: { operatorOrgId, propertyId: { in: propertyIds } },
    select: {
      id: true,
      parentSpaceId: true,
      status: true,
      isLeaf: true,
      chargeableArea: true,
      allocations: { select: { allocatedArea: true, fromDate: true, toDate: true, status: true } },
      holds: { select: { reservedArea: true, expiresAt: true, status: true } },
    },
  });
  return spaces;
}

export type InventoryStats = {
  totalSpaces: number;
  leasableArea: number;
  remainingArea: number;
  allocatedArea: number;
  occupancyPct: number;
};

export function computeStats(roots: SpaceNode[], now = new Date()): InventoryStats {
  let totalSpaces = 0;
  const countAll = (n: SpaceNode) => {
    totalSpaces++;
    n.children.forEach(countAll);
  };
  roots.forEach(countAll);

  const leasable = roots.reduce((s, r) => s + leasableArea(r), 0);
  const remaining = roots.reduce((s, r) => s + remainingArea(r, now), 0);
  const allocated = Math.max(0, leasable - remaining);
  return {
    totalSpaces,
    leasableArea: leasable,
    remainingArea: remaining,
    allocatedArea: allocated,
    occupancyPct: leasable > 0 ? Math.round((allocated / leasable) * 100) : 0,
  };
}

/** Flatten a forest with their computed availability for list/grid views. */
export function flattenWithStatus(roots: SpaceNode[], now = new Date()) {
  const out: { id: string; visual: ReturnType<typeof visualStatus>; remaining: number; state: ReturnType<typeof availabilityState> }[] = [];
  const walk = (n: SpaceNode) => {
    out.push({ id: n.id, visual: visualStatus(n, now), remaining: remainingArea(n, now), state: availabilityState(n, now) });
    n.children.forEach(walk);
  };
  roots.forEach(walk);
  return out;
}
