"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOperator } from "@/lib/auth/context";
import { assert } from "@/lib/rbac/permissions";
import { audit } from "@/lib/audit";
import { toJson } from "@/lib/json";
import { SPACE_LIFECYCLE } from "@/lib/enums";

export type SpaceActionResult = { ok?: boolean; error?: string };

async function getSpaceForOp(operatorOrgId: string, spaceId: string) {
  return prisma.space.findFirst({ where: { id: spaceId, operatorOrgId } });
}

export async function setSpaceVisibilityAction(spaceId: string, publish: boolean): Promise<SpaceActionResult> {
  const op = await requireOperator();
  const space = await getSpaceForOp(op.operatorOrgId, spaceId);
  if (!space) return { error: "Space not found." };
  assert(op.resolver.canForProperty("space:publish", space.propertyId), "You cannot publish spaces.");
  if (publish && space.status !== "available") {
    return { error: "Only spaces with an 'available' lifecycle can be published." };
  }
  await prisma.space.update({
    where: { id: spaceId },
    data: { visibility: publish ? "published" : "internal", publishedVersion: publish ? (space.publishedVersion ?? 0) + 1 : space.publishedVersion },
  });
  await audit({ operatorOrgId: op.operatorOrgId, actorUserId: op.user.id, action: publish ? "space.publish" : "space.unpublish", resourceType: "space", resourceId: spaceId });
  revalidatePath("/app/spaces");
  return { ok: true };
}

export async function setSpaceStatusAction(spaceId: string, status: string): Promise<SpaceActionResult> {
  const op = await requireOperator();
  if (!SPACE_LIFECYCLE.includes(status as (typeof SPACE_LIFECYCLE)[number])) return { error: "Invalid status." };
  const space = await getSpaceForOp(op.operatorOrgId, spaceId);
  if (!space) return { error: "Space not found." };
  assert(op.resolver.canForProperty("space:update", space.propertyId), "You cannot update spaces.");

  const data: { status: string; visibility?: string } = { status };
  // A space that leaves the 'available' lifecycle must not remain publicly visible.
  if (status !== "available" && space.visibility === "published") data.visibility = "internal";

  await prisma.space.update({ where: { id: spaceId }, data });
  await audit({
    operatorOrgId: op.operatorOrgId,
    actorUserId: op.user.id,
    action: "space.status",
    resourceType: "space",
    resourceId: spaceId,
    before: { status: space.status },
    after: { status },
  });
  revalidatePath("/app/spaces");
  return { ok: true };
}

const createSpaceSchema = z.object({
  name: z.string().min(1),
  code: z.string().min(1).regex(/^[A-Za-z0-9-]+$/),
  spaceTypeId: z.string().min(1),
  chargeableArea: z.coerce.number().positive(),
  capacity: z.coerce.number().int().nonnegative().optional(),
  seats: z.coerce.number().int().nonnegative().optional(),
  status: z.enum(SPACE_LIFECYCLE),
  visibility: z.enum(["internal", "published"]),
  parentSpaceId: z.string().optional().nullable(),
});

export async function createSpaceAction(floorId: string, _prev: SpaceActionResult, formData: FormData): Promise<SpaceActionResult> {
  const op = await requireOperator();
  const floor = await prisma.floor.findFirst({ where: { id: floorId, operatorOrgId: op.operatorOrgId }, include: { zones: true } });
  if (!floor) return { error: "Floor not found." };
  assert(op.resolver.canForProperty("space:create", floor.propertyId), "You cannot create spaces.");

  const parsed = createSpaceSchema.safeParse({
    name: formData.get("name"),
    code: String(formData.get("code") || "").toUpperCase(),
    spaceTypeId: formData.get("spaceTypeId"),
    chargeableArea: formData.get("chargeableArea"),
    capacity: formData.get("capacity") || undefined,
    seats: formData.get("seats") || undefined,
    status: formData.get("status") || "available",
    visibility: formData.get("visibility") || "internal",
    parentSpaceId: (formData.get("parentSpaceId") as string) || null,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  const dupe = await prisma.space.findFirst({ where: { propertyId: floor.propertyId, code: v.code } });
  if (dupe) return { error: "A space with this code already exists in this property." };

  // If nesting under a parent, guard against carving more than the parent's
  // unpartitioned free area (prevents overbooking / double-count).
  if (v.parentSpaceId) {
    const parent = await prisma.space.findFirst({ where: { id: v.parentSpaceId, operatorOrgId: op.operatorOrgId } });
    if (!parent) return { error: "Parent space not found." };
    const siblings = await prisma.space.findMany({ where: { parentSpaceId: parent.id }, select: { chargeableArea: true } });
    const used = siblings.reduce((s, c) => s + c.chargeableArea, 0);
    const free = parent.chargeableArea - used;
    if (v.chargeableArea > free + 1e-6) {
      return { error: `Only ${Math.floor(free)} sq ft is unpartitioned in the parent. Reduce the area.` };
    }
  }

  await prisma.$transaction(async (tx) => {
    const zoneId = floor.zones[0]?.id ?? null;
    await tx.space.create({
      data: {
        operatorOrgId: op.operatorOrgId,
        propertyId: floor.propertyId,
        floorId: floor.id,
        zoneId,
        spaceTypeId: v.spaceTypeId,
        parentSpaceId: v.parentSpaceId ?? null,
        code: v.code,
        name: v.name,
        isLeaf: true,
        chargeableArea: v.chargeableArea,
        usableArea: Math.round(v.chargeableArea * 0.92),
        capacity: v.capacity ?? null,
        seats: v.seats ?? null,
        status: v.status,
        visibility: v.visibility,
        publishedVersion: v.visibility === "published" ? 1 : null,
        amenities: toJson([]),
        width: Math.round(Math.sqrt(v.chargeableArea / 10.764) * 0.8),
        depth: Math.round(Math.sqrt(v.chargeableArea / 10.764) * 0.8),
      },
    });
    if (v.parentSpaceId) {
      await tx.space.update({ where: { id: v.parentSpaceId }, data: { isLeaf: false } });
    }
  });

  await audit({ operatorOrgId: op.operatorOrgId, actorUserId: op.user.id, action: "space.create", resourceType: "space", resourceId: v.code, after: { name: v.name, area: v.chargeableArea } });
  revalidatePath("/app/spaces");
  return { ok: true };
}
