import { prisma } from "@/lib/prisma";
import { forecastForMonthlyRent } from "@/lib/pricing/engine";
import { RULE_DEFAULTS } from "@/lib/config/defaults";

const FORECAST_ESCALATION = RULE_DEFAULTS.escalationPct;

export async function listCompanies(operatorOrgId: string) {
  const tenants = await prisma.org.findMany({
    where: { kind: "TENANT", operatorOrgId },
    orderBy: { createdAt: "desc" },
    include: {
      allocations: {
        where: { status: "active" },
        include: { space: { include: { floor: { include: { building: true } }, property: true } } },
      },
      applications: {
        where: { applicationKind: { in: ["expansion", "renewal"] } },
        select: { id: true, applicationKind: true, status: true },
      },
    },
  });

  return tenants.map((t) => {
    const totalArea = t.allocations.reduce((s, a) => s + a.allocatedArea, 0);
    const totalMonthly = t.allocations.reduce((s, a) => s + (a.monthlyRentMinor ?? 0), 0);
    const forecast = forecastForMonthlyRent(totalMonthly, FORECAST_ESCALATION);
    const froms = t.allocations.map((a) => a.fromDate).filter(Boolean) as Date[];
    const tos = t.allocations.map((a) => a.toDate).filter(Boolean) as Date[];
    const properties = Array.from(new Set(t.allocations.map((a) => a.space.property.name)));
    const rentalType = t.allocations[0]?.rentalType ?? "monthly";
    const currency = t.allocations[0]?.currency ?? "INR";
    return {
      id: t.id,
      name: t.name,
      status: t.status,
      allocations: t.allocations.length,
      totalArea,
      totalMonthlyMinor: totalMonthly,
      forecast12Minor: forecast.forecast12Minor,
      forecast24Minor: forecast.forecast24Minor,
      leaseFrom: froms.length ? new Date(Math.min(...froms.map((d) => d.getTime()))) : null,
      leaseTo: tos.length ? new Date(Math.max(...tos.map((d) => d.getTime()))) : null,
      properties,
      rentalType,
      currency,
      expansionRequests: t.applications.length,
    };
  });
}

export async function getCompanyDetail(operatorOrgId: string, tenantId: string) {
  const tenant = await prisma.org.findFirst({
    where: { id: tenantId, kind: "TENANT", operatorOrgId },
    include: {
      allocations: {
        where: { status: "active" },
        include: { space: { include: { floor: { include: { building: true } }, property: true } } },
      },
      applications: { orderBy: { createdAt: "desc" } },
      memberships: { include: { user: true, roles: { include: { role: true } } } },
    },
  });
  if (!tenant) return null;
  const totalMonthly = tenant.allocations.reduce((s, a) => s + (a.monthlyRentMinor ?? 0), 0);
  const forecast = forecastForMonthlyRent(totalMonthly, FORECAST_ESCALATION);
  return { tenant, totalMonthly, ...forecast, forecastEscalation: FORECAST_ESCALATION };
}
