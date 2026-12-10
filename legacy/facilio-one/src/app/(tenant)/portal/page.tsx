import Link from "next/link";
import { LayoutGrid, Wallet, Users, FileText, Building2 } from "lucide-react";
import { requireTenant } from "@/lib/auth/context";
import { getTenantOverview } from "@/lib/tenant/queries";
import { formatArea, formatDate } from "@/lib/utils";
import { formatMoney, formatMoneyCompact } from "@/lib/money";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export default async function TenantOverviewPage() {
  const t = await requireTenant();
  const data = await getTenantOverview(t.org.id);

  return (
    <div className="space-y-6">
      <PageHeader title={`Welcome, ${t.user.name.split(" ")[0]}`} description={`${t.org.name} · tenant workspace`} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Leased area" value={formatArea(data.totalArea)} sub={`${data.allocations.length} space(s)`} href="/portal/spaces" icon={LayoutGrid} tone="green" />
        <StatCard label="Monthly rent" value={data.totalMonthly ? formatMoneyCompact(data.totalMonthly) : "—"} sub="Current" href="/portal/invoices" icon={Wallet} tone="navy" />
        <StatCard label="Users" value={data.memberCount} sub="Authorised" href="/portal/users" icon={Users} tone="green" />
        <StatCard label="Documents" value={data.docCount} sub="On file" href="/portal/documents" icon={FileText} tone="navy" />
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Your spaces</CardTitle>
          <Link href="/portal/spaces" className="text-sm font-medium text-green hover:underline">View all →</Link>
        </CardHeader>
        <CardContent>
          {data.allocations.length ? (
            <div className="divide-y divide-line">
              {data.allocations.map((a) => (
                <div key={a.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="text-sm font-medium text-ink">{a.space.name}</p>
                    <p className="text-xs text-muted">{a.space.property.name} · {a.space.floor.building.code} · {a.space.floor.name}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-ink">{formatArea(a.allocatedArea)}</p>
                    <p className="text-xs text-muted">{a.monthlyRentMinor ? formatMoney(a.monthlyRentMinor, a.currency) + "/mo" : ""}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={Building2} title="No spaces yet" description="Your allocated spaces will appear here once your lease is active." />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex items-center justify-between p-5">
          <div>
            <p className="text-sm font-semibold text-ink">Need more space?</p>
            <p className="text-sm text-muted">Request an expansion — compare live availability and get an instant estimate.</p>
          </div>
          <Link href="/portal/expansion" className="rounded-full bg-green px-4 py-2 text-sm font-semibold text-white hover:bg-green-soft">
            Request expansion
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
