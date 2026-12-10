"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOperator } from "@/lib/auth/context";
import { assert } from "@/lib/rbac/permissions";
import { audit } from "@/lib/audit";
import { toJson } from "@/lib/json";
import { invalidateConfigCache } from "@/lib/config/resolver";

const propertySchema = z.object({
  name: z.string().min(2, "Name is required"),
  code: z.string().min(2, "Code is required").regex(/^[A-Za-z0-9-]+$/, "Letters, numbers and hyphens only"),
  propertyTypeId: z.string().min(1, "Choose a property type"),
  timezone: z.string().min(1),
  currency: z.string().min(1),
  locale: z.string().min(1),
  tagline: z.string().optional(),
  city: z.string().optional(),
  primaryIndustryId: z.string().min(1, "Choose a primary industry"),
  secondaryIndustryIds: z.array(z.string()).optional(),
});

export type FormResult = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> };

export async function createPropertyAction(_prev: FormResult, formData: FormData): Promise<FormResult> {
  const op = await requireOperator();
  assert(op.resolver.can("property:create"), "You cannot create properties.");

  const raw = {
    name: String(formData.get("name") || ""),
    code: String(formData.get("code") || "").toUpperCase(),
    propertyTypeId: String(formData.get("propertyTypeId") || ""),
    timezone: String(formData.get("timezone") || "Asia/Kolkata"),
    currency: String(formData.get("currency") || "INR"),
    locale: String(formData.get("locale") || "en-IN"),
    tagline: String(formData.get("tagline") || ""),
    city: String(formData.get("city") || ""),
    primaryIndustryId: String(formData.get("primaryIndustryId") || ""),
    secondaryIndustryIds: formData.getAll("secondaryIndustryIds").map(String).filter(Boolean),
  };
  const parsed = propertySchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] = issue.message;
    return { error: "Please fix the highlighted fields.", fieldErrors };
  }
  const v = parsed.data;

  const dupe = await prisma.property.findFirst({ where: { operatorOrgId: op.operatorOrgId, code: v.code } });
  if (dupe) return { fieldErrors: { code: "A property with this code already exists." }, error: "Duplicate code." };

  let propertyId = "";
  await prisma.$transaction(async (tx) => {
    const property = await tx.property.create({
      data: {
        operatorOrgId: op.operatorOrgId,
        propertyTypeId: v.propertyTypeId,
        name: v.name,
        code: v.code,
        timezone: v.timezone,
        currency: v.currency,
        locale: v.locale,
        address: v.city ? toJson({ city: v.city, country: "India" }) : null,
        branding: v.tagline ? toJson({ tagline: v.tagline }) : null,
        status: "active",
      },
    });
    propertyId = property.id;

    const industries = [
      { industryProfileId: v.primaryIndustryId, priority: 10, isPrimary: true },
      ...(v.secondaryIndustryIds ?? [])
        .filter((id) => id !== v.primaryIndustryId)
        .map((id, i) => ({ industryProfileId: id, priority: 5 - i, isPrimary: false })),
    ];
    await tx.propertyIndustry.createMany({
      data: industries.map((i) => ({ propertyId: property.id, ...i })),
    });
    // Empty PROPERTY config profile for future overrides.
    await tx.configProfile.create({ data: { level: "PROPERTY", refId: property.id, version: 1, status: "published", note: "Property overrides" } });
  });

  await audit({
    operatorOrgId: op.operatorOrgId,
    orgId: op.org.id,
    actorUserId: op.user.id,
    action: "property.create",
    resourceType: "property",
    resourceId: propertyId,
    after: { name: v.name, code: v.code },
  });
  invalidateConfigCache(propertyId);
  revalidatePath("/app/properties");
  redirect(`/app/properties/${propertyId}`);
}

const buildingSchema = z.object({
  name: z.string().min(1),
  code: z.string().min(1).regex(/^[A-Za-z0-9-]+$/),
  levels: z.coerce.number().int().min(1).max(60),
});

export async function createBuildingAction(propertyId: string, _prev: FormResult, formData: FormData): Promise<FormResult> {
  const op = await requireOperator();
  assert(op.resolver.canForProperty("building:create", propertyId), "You cannot add buildings here.");
  const property = await prisma.property.findFirst({ where: { id: propertyId, operatorOrgId: op.operatorOrgId } });
  if (!property) return { error: "Property not found." };

  const parsed = buildingSchema.safeParse({
    name: String(formData.get("name") || ""),
    code: String(formData.get("code") || "").toUpperCase(),
    levels: formData.get("levels"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const building = await prisma.building.create({
    data: {
      operatorOrgId: op.operatorOrgId,
      propertyId,
      name: parsed.data.name,
      code: parsed.data.code,
      floorsCount: parsed.data.levels,
      visibility: "published",
    },
  });
  // Auto-create floors G..(levels-1)
  const names = ["Ground floor", "First floor", "Second floor", "Third floor", "Fourth floor", "Fifth floor", "Sixth floor"];
  for (let level = 0; level < parsed.data.levels; level++) {
    await prisma.floor.create({
      data: {
        operatorOrgId: op.operatorOrgId,
        propertyId,
        buildingId: building.id,
        level,
        name: names[level] ?? `Level ${level}`,
        visibility: "published",
      },
    });
  }
  await audit({ operatorOrgId: op.operatorOrgId, orgId: op.org.id, actorUserId: op.user.id, action: "building.create", resourceType: "building", resourceId: building.id, after: { name: parsed.data.name } });
  revalidatePath(`/app/properties/${propertyId}`);
  return { ok: true };
}

export async function updatePropertyBrandingAction(propertyId: string, _prev: FormResult, formData: FormData): Promise<FormResult> {
  const op = await requireOperator();
  assert(op.resolver.canForProperty("branding:update", propertyId) || op.resolver.can("property:update"), "Not allowed.");
  const property = await prisma.property.findFirst({ where: { id: propertyId, operatorOrgId: op.operatorOrgId } });
  if (!property) return { error: "Property not found." };
  const tagline = String(formData.get("tagline") || "");
  const description = String(formData.get("description") || "");
  await prisma.property.update({ where: { id: propertyId }, data: { branding: toJson({ tagline }), description } });
  await audit({ operatorOrgId: op.operatorOrgId, actorUserId: op.user.id, action: "property.update", resourceType: "property", resourceId: propertyId });
  revalidatePath(`/app/properties/${propertyId}`);
  return { ok: true };
}
