"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOperator } from "@/lib/auth/context";
import { assert } from "@/lib/rbac/permissions";
import { audit } from "@/lib/audit";
import { toMinor } from "@/lib/money";
import { CHARGE_TYPES, RATE_UNITS, RATE_PERIODS } from "@/lib/enums";

const itemSchema = z.object({
  chargeType: z.enum(CHARGE_TYPES),
  unit: z.enum(RATE_UNITS),
  amount: z.number().nonnegative(),
  period: z.enum(RATE_PERIODS),
  taxRatePct: z.number().min(0).max(100).default(0),
  taxInclusive: z.boolean().default(false),
  refundable: z.boolean().default(false),
  escalationPct: z.number().min(0).max(100).default(0),
  label: z.string().optional(),
});

const cardSchema = z.object({
  propertyId: z.string().min(1),
  name: z.string().min(2),
  scopeType: z.string().default("property"),
  currency: z.string().default("INR"),
  effectiveFrom: z.string().optional(),
  publish: z.boolean().default(false),
  items: z.array(itemSchema).min(1, "Add at least one charge line"),
});

export type RateCardResult = { ok?: boolean; error?: string };

export async function createRateCardAction(_prev: RateCardResult, formData: FormData): Promise<RateCardResult> {
  const op = await requireOperator();
  const propertyId = String(formData.get("propertyId") || "");
  assert(op.resolver.canForProperty("rate_card:create", propertyId) || op.resolver.can("rate_card:create"), "You cannot create rate cards.");

  let itemsRaw: unknown;
  try {
    itemsRaw = JSON.parse(String(formData.get("items") || "[]"));
  } catch {
    return { error: "Invalid charge lines." };
  }
  const parsed = cardSchema.safeParse({
    propertyId,
    name: String(formData.get("name") || ""),
    scopeType: String(formData.get("scopeType") || "property"),
    currency: String(formData.get("currency") || "INR"),
    effectiveFrom: String(formData.get("effectiveFrom") || ""),
    publish: formData.get("publish") === "on" || formData.get("publish") === "true",
    items: itemsRaw,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  const property = await prisma.property.findFirst({ where: { id: v.propertyId, operatorOrgId: op.operatorOrgId } });
  if (!property) return { error: "Property not found." };

  let cardId = "";
  await prisma.$transaction(async (tx) => {
    if (v.publish) {
      await tx.rateCard.updateMany({
        where: { operatorOrgId: op.operatorOrgId, propertyId: v.propertyId, scopeType: v.scopeType, isActive: true },
        data: { isActive: false, status: "archived" },
      });
    }
    const card = await tx.rateCard.create({
      data: {
        operatorOrgId: op.operatorOrgId,
        propertyId: v.propertyId,
        name: v.name,
        scopeType: v.scopeType,
        currency: v.currency,
        effectiveFrom: v.effectiveFrom ? new Date(v.effectiveFrom) : new Date(),
        isActive: v.publish,
        status: v.publish ? "published" : "draft",
      },
    });
    cardId = card.id;
    await tx.rateCardItem.createMany({
      data: v.items.map((it, i) => ({
        operatorOrgId: op.operatorOrgId,
        rateCardId: card.id,
        chargeType: it.chargeType,
        unit: it.unit,
        amountMinor: toMinor(it.amount),
        period: it.period,
        taxRatePct: it.taxRatePct,
        taxInclusive: it.taxInclusive,
        refundable: it.refundable,
        escalationPct: it.escalationPct,
        label: it.label || null,
        order: i,
      })),
    });
  });

  await audit({ operatorOrgId: op.operatorOrgId, actorUserId: op.user.id, action: "rate_card.create", resourceType: "rate_card", resourceId: cardId, after: { name: v.name, published: v.publish } });
  revalidatePath("/app/rate-cards");
  redirect(`/app/rate-cards?property=${v.propertyId}`);
}

export async function setRateCardActiveAction(cardId: string, active: boolean): Promise<RateCardResult> {
  const op = await requireOperator();
  const card = await prisma.rateCard.findFirst({ where: { id: cardId, operatorOrgId: op.operatorOrgId } });
  if (!card) return { error: "Rate card not found." };
  assert(op.resolver.canForProperty("rate_card:publish", card.propertyId) || op.resolver.can("rate_card:publish"), "You cannot publish rate cards.");

  await prisma.$transaction(async (tx) => {
    if (active) {
      await tx.rateCard.updateMany({
        where: { operatorOrgId: op.operatorOrgId, propertyId: card.propertyId, scopeType: card.scopeType, isActive: true, id: { not: cardId } },
        data: { isActive: false, status: "archived" },
      });
      await tx.rateCard.update({ where: { id: cardId }, data: { isActive: true, status: "published" } });
    } else {
      await tx.rateCard.update({ where: { id: cardId }, data: { isActive: false, status: "archived" } });
    }
  });
  await audit({ operatorOrgId: op.operatorOrgId, actorUserId: op.user.id, action: active ? "rate_card.publish" : "rate_card.archive", resourceType: "rate_card", resourceId: cardId });
  revalidatePath("/app/rate-cards");
  return { ok: true };
}
