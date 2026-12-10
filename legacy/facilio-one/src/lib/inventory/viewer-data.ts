import { prisma } from "@/lib/prisma";
import { parseJson } from "@/lib/json";
import { resolveConfigForProperty, getRule } from "@/lib/config/resolver";
import { computeEstimate, type RateItemInput } from "@/lib/pricing/engine";
import { buildForest } from "./queries";
import {
  availabilityState,
  remainingArea,
  visualStatus,
  isPubliclyVisible,
  type SpaceNode,
} from "./availability";
import type { VisualStatus } from "@/lib/enums";

export type InventorySpace = {
  id: string;
  code: string;
  name: string;
  typeName: string;
  typeCategory: string;
  floorId: string;
  parentSpaceId: string | null;
  isLeaf: boolean;
  chargeableArea: number;
  usableArea: number | null;
  capacity: number | null;
  seats: number | null;
  amenities: string[];
  status: string;
  visibility: string;
  visual: VisualStatus;
  remainingArea: number;
  posX: number;
  posY: number;
  width: number | null;
  depth: number | null;
  currency: string;
  monthlyTotalMinor: number;
  depositMinor: number;
};

export type InventoryFloor = {
  id: string;
  name: string;
  level: number;
  buildingId: string;
  width: number | null;
  depth: number | null;
  status: string;
  visibility: string;
  spaces: InventorySpace[];
};

export type InventoryBuilding = {
  id: string;
  name: string;
  code: string;
  posX: number;
  posY: number;
  width: number | null;
  depth: number | null;
  status: string;
  visibility: string;
  floors: InventoryFloor[];
};

export type InventoryModel = {
  propertyId: string;
  propertyName: string;
  currency: string;
  hasRateCard: boolean;
  buildings: InventoryBuilding[];
};

export async function loadInventoryModel(
  operatorOrgId: string,
  propertyId: string,
  opts: { publishedOnly?: boolean } = {},
): Promise<InventoryModel> {
  const property = await prisma.property.findFirstOrThrow({
    where: { id: propertyId, operatorOrgId },
    select: { id: true, name: true, currency: true },
  });

  const [config, rateCard, buildings, allSpaces] = await Promise.all([
    resolveConfigForProperty(propertyId),
    prisma.rateCard.findFirst({
      where: { operatorOrgId, propertyId, isActive: true, status: "published" },
      orderBy: { priority: "desc" },
      include: { items: true },
    }),
    prisma.building.findMany({
      where: { operatorOrgId, propertyId },
      orderBy: { code: "asc" },
      include: { floors: { orderBy: { level: "asc" } } },
    }),
    prisma.space.findMany({
      where: { operatorOrgId, propertyId },
      include: {
        spaceType: true,
        allocations: { select: { allocatedArea: true, fromDate: true, toDate: true, status: true } },
        holds: { select: { reservedArea: true, expiresAt: true, status: true } },
      },
    }),
  ]);

  // Availability forest over all spaces of the property.
  const forest = buildForest(
    allSpaces.map((s) => ({
      id: s.id,
      parentSpaceId: s.parentSpaceId,
      status: s.status,
      isLeaf: s.isLeaf,
      chargeableArea: s.chargeableArea,
      allocations: s.allocations,
      holds: s.holds,
    })),
  );
  const nodeById = new Map<string, SpaceNode>();
  const index = (n: SpaceNode) => {
    nodeById.set(n.id, n);
    n.children.forEach(index);
  };
  forest.forEach(index);

  const rateItems: RateItemInput[] = (rateCard?.items ?? []).map((i) => ({
    chargeType: i.chargeType as RateItemInput["chargeType"],
    unit: i.unit as RateItemInput["unit"],
    amountMinor: i.amountMinor,
    period: i.period as RateItemInput["period"],
    taxRatePct: i.taxRatePct,
    taxInclusive: i.taxInclusive,
    refundable: i.refundable,
    escalationPct: i.escalationPct,
    label: i.label,
  }));
  const depositMonths = getRule(config, "depositMonths", 3);
  const dayCountBasis = getRule(config, "dayCountBasis", 30);
  const prorationBasis = getRule(config, "prorationBasis", "thirty_day") as "thirty_day" | "actual";

  const estimateFor = (area: number) =>
    computeEstimate({
      currency: property.currency,
      area,
      termMonths: 12,
      rentalType: "monthly",
      items: rateItems,
      depositMonths,
      dayCountBasis,
      prorationBasis,
    });

  const spacesByFloor = new Map<string, InventorySpace[]>();
  for (const s of allSpaces) {
    if (opts.publishedOnly && !isPubliclyVisible(s)) continue;
    const node = nodeById.get(s.id)!;
    const est = rateItems.length ? estimateFor(s.chargeableArea) : null;
    const inv: InventorySpace = {
      id: s.id,
      code: s.code,
      name: s.name,
      typeName: s.spaceType.name,
      typeCategory: s.spaceType.category,
      floorId: s.floorId,
      parentSpaceId: s.parentSpaceId,
      isLeaf: s.isLeaf,
      chargeableArea: s.chargeableArea,
      usableArea: s.usableArea,
      capacity: s.capacity,
      seats: s.seats,
      amenities: parseJson<string[]>(s.amenities as string | null, []),
      status: s.status,
      visibility: s.visibility,
      visual: visualStatus(node),
      remainingArea: remainingArea(node),
      posX: s.posX,
      posY: s.posY,
      width: s.width,
      depth: s.depth,
      currency: property.currency,
      monthlyTotalMinor: est?.monthlyTotalMinor ?? 0,
      depositMinor: est?.depositMinor ?? 0,
    };
    if (!spacesByFloor.has(s.floorId)) spacesByFloor.set(s.floorId, []);
    spacesByFloor.get(s.floorId)!.push(inv);
  }

  const invBuildings: InventoryBuilding[] = [];
  for (const b of buildings) {
    if (opts.publishedOnly && b.visibility !== "published") continue;
    const floors: InventoryFloor[] = [];
    for (const f of b.floors) {
      if (opts.publishedOnly && f.visibility !== "published") continue;
      const spaces = spacesByFloor.get(f.id) ?? [];
      if (opts.publishedOnly && spaces.length === 0) continue;
      floors.push({
        id: f.id,
        name: f.name,
        level: f.level,
        buildingId: b.id,
        width: f.width,
        depth: f.depth,
        status: f.status,
        visibility: f.visibility,
        spaces,
      });
    }
    if (opts.publishedOnly && floors.length === 0) continue;
    invBuildings.push({
      id: b.id,
      name: b.name,
      code: b.code,
      posX: b.posX,
      posY: b.posY,
      width: b.width,
      depth: b.depth,
      status: b.status,
      visibility: b.visibility,
      floors,
    });
  }

  return {
    propertyId: property.id,
    propertyName: property.name,
    currency: property.currency,
    hasRateCard: rateItems.length > 0,
    buildings: invBuildings,
  };
}
