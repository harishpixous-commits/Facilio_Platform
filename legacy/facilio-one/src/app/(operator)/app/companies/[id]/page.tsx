import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, TrendingUp, Users } from "lucide-react";
import { requireOperator } from "@/lib/auth/context";
import { getCompanyDetail } from "@/lib/companies/queries";
import { formatArea, formatDate, initials } from "@/lib/utils";
import { formatMoney, formatMoneyCompact } from "@/lib/money";
import { titleCase } from "@/lib/enums";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";

export const dynamic = "force-dynamic";

export default async function CompanyDetailPage({ params }: { params: { id: string } }) {
  const op = await requireOperator();
  const detail = await getCompanyDetail(op.operatorOrgId, params.id);
  if (!detail) notFound();
  const { tenant } = detail;
  const currency = tenant.allocations[0]?.currency ?? "INR";

  return (
    <div className="space-y-6">
      <Link href="/app/companies" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Companies
      </Link>
      <PageHeader
        title={tenant.name}
        description={tenant.legalName ?? undefined}
        actions={<Badge tone={tenant.status === "active" ? "green" : "neutral"}>{titleCase(tenant.status)}</Badge>}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Mini label="Monthly rent" value={formatMoney(detail.totalMonthly, currency)} />
        <Mini label="12-mo forecast" value={formatMoneyCompact(detail.forecast12Minor, currency)} />
        <Mini label={`24-mo (+${detail.forecastEscalation}%)`} value={formatMoneyCompact(detail.forecast24Minor, currency)} />
        <Mini label="Allocations" value={String(tenant.allocations.length)} />
      </div>

      <Card>
        <CardHeader className="flex-row items-center gap-2">
          <Building2 className="h-4 w-4 text-green" />
          <CardTitle>Space allocations</CardTitle>
        </CardHeader>
        <CardContent>
          {tenant.allocations.length ? (
            <Table>
              <THead>
                <TR>
                  <TH>Space</TH>
                  <TH>Location</TH>
                  <TH className="text-right">Area</TH>
                  <TH>Rental</TH>
                  <TH className="text-right">Monthly</TH>
                  <TH>Approved lease</TH>
                </TR>
              </THead>
              <TBody>
                {tenant.allocations.map((a) => (
                  <TR key={a.id}>
                    <TD className="font-medium text-ink">{a.space.name}</TD>
                    <TD className="text-xs text-muted">{a.space.property.name} · {a.space.floor.building.code} · {a.space.floor.name}</TD>
                    <TD className="text-right">{formatArea(a.allocatedArea)}</TD>
                    <TD className="text-xs">{titleCase(a.rentalType)}</TD>
                    <TD className="text-right">{a.monthlyRentMinor ? formatMoney(a.monthlyRentMinor, a.currency) : "—"}</TD>
                    <TD className="text-xs text-muted">{formatDate(a.fromDate)} → {a.toDate ? formatDate(a.toDate) : "open"}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          ) : (
            <p className="text-sm text-muted">No active allocations.</p>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center gap-2">
            <TrendingUp className="h-4 w-4 text-green" />
            <CardTitle>Expansion & renewal requests</CardTitle>
          </CardHeader>
          <CardContent>
            {tenant.applications.filter((a) => a.applicationKind !== "new").length ? (
              <div className="space-y-2">
                {tenant.applications.filter((a) => a.applicationKind !== "new").map((a) => (
                  <Link key={a.id} href={`/app/applications/${a.id}`} className="flex items-center justify-between rounded-lg border border-line p-2.5 hover:border-green/40">
                    <div>
                      <p className="text-sm font-medium text-ink">{a.reference}</p>
                      <p className="text-xs text-muted">{titleCase(a.applicationKind)}</p>
                    </div>
                    <Badge tone="amber">{titleCase(a.status)}</Badge>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted">No expansion or renewal requests.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center gap-2">
            <Users className="h-4 w-4 text-green" />
            <CardTitle>Authorised users</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {tenant.memberships.map((m) => (
                <div key={m.id} className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">{initials(m.user.name)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{m.user.name}</p>
                    <p className="truncate text-xs text-muted">{m.user.email}</p>
                  </div>
                  <Badge tone="neutral">{m.roles.map((r) => r.role.name).join(", ") || "—"}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-card p-3">
      <div className="text-lg font-bold text-ink">{value}</div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  );
}
