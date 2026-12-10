import Link from "next/link";
import { Building2, LayoutGrid, ClipboardList, Users, Wallet, CalendarClock, TrendingUp, Gauge } from "lucide-react";
import { requireOperator } from "@/lib/auth/context";
import { prisma } from "@/lib/prisma";
import { accessiblePropertyIds, loadSpacesRaw, buildForest, computeStats } from "@/lib/inventory/queries";
import { OPEN_APPLICATION_STATUSES, titleCase } from "@/lib/enums";
import { formatArea, formatDate } from "@/lib/utils";
import { formatMoneyCompact } from "@/lib/money";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export default async function OverviewPage() {
  const op = await requireOperator();
  const propIds = await accessiblePropertyIds(op.operatorOrgId, op.resolver, "property:read");

  const [properties, spacesRaw, openAppCount, companies, allocations, recentApps] = await Promise.all([
    prisma.property.count({ where: { operatorOrgId: op.operatorOrgId, id: { in: propIds } } }),
    loadSpacesRaw(op.operatorOrgId, propIds),
    prisma.application.count({ where: { operatorOrgId: op.operatorOrgId, status: { in: OPEN_APPLICATION_STATUSES } } }),
    prisma.org.count({ where: { kind: "TENANT", operatorOrgId: op.operatorOrgId } }),
    prisma.spaceAllocation.findMany({
      where: { operatorOrgId: op.operatorOrgId, status: "active" },
      select: { monthlyRentMinor: true, toDate: true, tenantOrg: { select: { name: true } }, space: { select: { name: true } } },
    }),
    prisma.application.findMany({
      where: { operatorOrgId: op.operatorOrgId },
      orderBy: { updatedAt: "desc" },
      take: 6,
      select: { id: true, reference: true, companyName: true, status: true, updatedAt: true },
    }),
  ]);

  const stats = computeStats(buildForest(spacesRaw));
  const mrrMinor = allocations.reduce((s, a) => s + (a.monthlyRentMinor ?? 0), 0);
  const in90 = new Date(Date.now() + 90 * 86400 * 1000);
  const expiring = allocations.filter((a) => a.toDate && a.toDate <= in90);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description="Real-time view of occupancy, inventory, leasing and revenue across your portfolio."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Occupancy" value={`${stats.occupancyPct}%`} sub={`${formatArea(stats.allocatedArea)} allocated`} href="/app/spaces" icon={Gauge} tone="green" />
        <StatCard label="Available area" value={formatArea(stats.remainingArea)} sub={`${stats.totalSpaces} spaces`} href="/app/spaces?status=available" icon={LayoutGrid} tone="navy" />
        <StatCard label="Monthly recurring" value={formatMoneyCompact(mrrMinor)} sub={`${allocations.length} active leases`} href="/app/companies" icon={TrendingUp} tone="green" />
        <StatCard label="Open applications" value={openAppCount} sub="In the pipeline" href="/app/applications" icon={ClipboardList} tone="orange" />
        <StatCard label="Properties" value={properties} sub="Configured" href="/app/properties" icon={Building2} tone="navy" />
        <StatCard label="Companies" value={companies} sub="Registered tenants" href="/app/companies" icon={Users} tone="green" />
        <StatCard label="Expiring ≤90d" value={expiring.length} sub="Leases up for renewal" href="/app/companies?filter=expiring" icon={CalendarClock} tone="amber" />
        <StatCard label="Receivables" value="—" sub="Phase 2 · billing" href="/app/billing" icon={Wallet} tone="red" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Recent applications</CardTitle>
            <Link href="/app/applications" className="text-sm font-medium text-green hover:underline">
              View pipeline →
            </Link>
          </CardHeader>
          <CardContent>
            {recentApps.length ? (
              <div className="divide-y divide-line">
                {recentApps.map((a) => (
                  <Link key={a.id} href={`/app/applications/${a.id}`} className="flex items-center gap-3 py-2.5 hover:opacity-80">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{a.companyName}</p>
                      <p className="text-xs text-muted">{a.reference} · {formatDate(a.updatedAt)}</p>
                    </div>
                    <Badge tone={a.status === "active" ? "green" : a.status === "rejected" ? "red" : "amber"}>{titleCase(a.status)}</Badge>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState icon={ClipboardList} title="No applications yet" description="Applications submitted through onboarding appear here." />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Inventory health</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Row label="Leasable area" value={formatArea(stats.leasableArea)} />
            <Row label="Allocated" value={formatArea(stats.allocatedArea)} />
            <Row label="Available" value={formatArea(stats.remainingArea)} />
            <div className="pt-1">
              <div className="mb-1 flex items-center justify-between text-xs text-muted">
                <span>Occupancy</span>
                <span>{stats.occupancyPct}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-paper">
                <div className="h-full rounded-full bg-green" style={{ width: `${stats.occupancyPct}%` }} />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-2">
              <StatusBadge status="available" size="sm" />
              <StatusBadge status="partially_allocated" size="sm" />
              <StatusBadge status="held" size="sm" />
              <StatusBadge status="under_maintenance" size="sm" />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-muted">{label}</span>
      <span className="font-semibold text-ink">{value}</span>
    </div>
  );
}
