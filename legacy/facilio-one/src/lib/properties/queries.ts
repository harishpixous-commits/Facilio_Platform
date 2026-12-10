import { prisma } from "@/lib/prisma";
import { buildForest, computeStats, loadSpacesRaw } from "@/lib/inventory/queries";

export async function listPropertiesWithStats(operatorOrgId: string, propertyIds: string[]) {
  const properties = await prisma.property.findMany({
    where: { operatorOrgId, id: { in: propertyIds } },
    orderBy: { createdAt: "asc" },
    include: {
      propertyType: true,
      industries: { include: { industryProfile: true }, orderBy: { priority: "desc" } },
      _count: { select: { buildings: true, floors: true, spaces: true } },
    },
  });

  const result = [];
  for (const p of properties) {
    const raw = await loadSpacesRaw(operatorOrgId, [p.id]);
    const stats = computeStats(buildForest(raw));
    result.push({ ...p, stats });
  }
  return result;
}

export async function getPropertyDetail(operatorOrgId: string, propertyId: string) {
  const property = await prisma.property.findFirst({
    where: { id: propertyId, operatorOrgId },
    include: {
      propertyType: true,
      industries: { include: { industryProfile: true }, orderBy: { priority: "desc" } },
      buildings: {
        orderBy: { code: "asc" },
        include: {
          _count: { select: { floors: true } },
          floors: { orderBy: { level: "asc" }, include: { _count: { select: { spaces: true } } } },
        },
      },
    },
  });
  return property;
}

export async function getPropertyOptions() {
  const [types, industries] = await Promise.all([
    prisma.propertyType.findMany({ orderBy: { name: "asc" } }),
    prisma.industryProfile.findMany({ orderBy: { name: "asc" } }),
  ]);
  return { types, industries };
}
