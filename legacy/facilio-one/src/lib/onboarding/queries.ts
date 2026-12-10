import { prisma } from "@/lib/prisma";
import { resolveConfigForProperty, requiredDocsFor, getRule } from "@/lib/config/resolver";
import { loadInventoryModel } from "@/lib/inventory/viewer-data";
import { parseJson } from "@/lib/json";
import type { RateItemInput } from "@/lib/pricing/engine";

export async function listPublicProperties() {
  const properties = await prisma.property.findMany({
    where: { status: "active" },
    include: { propertyType: true, industries: { include: { industryProfile: true }, orderBy: { priority: "desc" } } },
    orderBy: { createdAt: "asc" },
  });
  const out = [];
  for (const p of properties) {
    const publishedCount = await prisma.space.count({ where: { propertyId: p.id, visibility: "published", status: "available" } });
    if (publishedCount === 0) continue;
    out.push({
      id: p.id,
      name: p.name,
      type: p.propertyType.name,
      city: parseJson<{ city?: string }>(p.address as string | null, {}).city ?? null,
      tagline: parseJson<{ tagline?: string }>(p.branding as string | null, {}).tagline ?? null,
      industries: p.industries.map((i) => i.industryProfile.name),
      publishedCount,
    });
  }
  return out;
}

export async function getPublicOnboardingData(propertyId: string) {
  const property = await prisma.property.findFirst({ where: { id: propertyId, status: "active" } });
  if (!property) return null;

  const [config, rateCard, model] = await Promise.all([
    resolveConfigForProperty(propertyId),
    prisma.rateCard.findFirst({ where: { propertyId, isActive: true, status: "published" }, include: { items: true } }),
    loadInventoryModel(property.operatorOrgId, propertyId, { publishedOnly: true }),
  ]);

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

  return {
    property: { id: property.id, name: property.name, currency: property.currency, operatorOrgId: property.operatorOrgId },
    requiredDocs: requiredDocsFor(config, "tenant"),
    rateItems,
    rules: {
      depositMonths: getRule(config, "depositMonths", 3),
      dayCountBasis: getRule(config, "dayCountBasis", 30),
      prorationBasis: getRule(config, "prorationBasis", "thirty_day") as "thirty_day" | "actual",
    },
    model,
  };
}

export async function trackApplication(reference: string, email: string) {
  const app = await prisma.application.findFirst({
    where: { reference: reference.trim().toUpperCase(), contactEmail: email.trim().toLowerCase() },
    include: { property: { select: { name: true } }, events: { orderBy: { createdAt: "asc" } }, documents: true },
  });
  return app;
}
