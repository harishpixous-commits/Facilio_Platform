import { prisma } from "@/lib/prisma";
import { forecastForMonthlyRent } from "@/lib/pricing/engine";
import { RULE_DEFAULTS } from "@/lib/config/defaults";

export async function getTenantAllocations(tenantOrgId: string) {
  return prisma.spaceAllocation.findMany({
    where: { tenantOrgId, status: "active" },
    include: { space: { include: { floor: { include: { building: true } }, property: true } } },
    orderBy: { fromDate: "asc" },
  });
}

export async function getTenantOverview(tenantOrgId: string) {
  const [org, allocations, memberCount, docCount, apps] = await Promise.all([
    prisma.org.findUnique({ where: { id: tenantOrgId } }),
    getTenantAllocations(tenantOrgId),
    prisma.membership.count({ where: { orgId: tenantOrgId } }),
    prisma.applicationDocument.count({ where: { application: { tenantOrgId } } }),
    prisma.application.count({ where: { tenantOrgId, applicationKind: { in: ["expansion", "renewal"] } } }),
  ]);
  const totalArea = allocations.reduce((s, a) => s + a.allocatedArea, 0);
  const totalMonthly = allocations.reduce((s, a) => s + (a.monthlyRentMinor ?? 0), 0);
  const forecast = forecastForMonthlyRent(totalMonthly, RULE_DEFAULTS.escalationPct);
  return { org, allocations, memberCount, docCount, expansionCount: apps, totalArea, totalMonthly, ...forecast };
}

export async function getTenantMembers(tenantOrgId: string) {
  return prisma.membership.findMany({
    where: { orgId: tenantOrgId },
    include: { user: true, roles: { include: { role: true } } },
    orderBy: { createdAt: "asc" },
  });
}

export async function getTenantDocuments(tenantOrgId: string) {
  return prisma.applicationDocument.findMany({
    where: { application: { tenantOrgId } },
    include: { storedDocument: true, application: { select: { reference: true } } },
    orderBy: { createdAt: "desc" },
  });
}

export async function getTenantApplications(tenantOrgId: string) {
  return prisma.application.findMany({ where: { tenantOrgId }, orderBy: { createdAt: "desc" }, include: { property: { select: { name: true } } } });
}
