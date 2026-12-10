import { LayoutGrid } from "lucide-react";
import { requireTenant } from "@/lib/auth/context";
import { getTenantAllocations } from "@/lib/tenant/queries";
import { formatArea, formatDate } from "@/lib/utils";
import { formatMoney } from "@/lib/money";
import { titleCase } from "@/lib/enums";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";

export const dynamic = "force-dynamic";
export const metadata = { title: "Spaces" };

export default async function TenantSpacesPage() {
  const t = await requireTenant();
  const allocations = await getTenantAllocations(t.org.id);

  return (
    <div className="space-y-6">
      <PageHeader title="Your spaces" description="Spaces allocated to your company across the operator's properties." />
      {allocations.length ? (
        <Card>
          <Table>
            <THead>
              <TR><TH>Space</TH><TH>Property</TH><TH>Location</TH><TH className="text-right">Area</TH><TH>Rental</TH><TH className="text-right">Monthly</TH><TH>Lease</TH></TR>
            </THead>
            <TBody>
              {allocations.map((a) => (
                <TR key={a.id}>
                  <TD className="font-medium text-ink">{a.space.name}</TD>
                  <TD className="text-xs text-muted">{a.space.property.name}</TD>
                  <TD className="text-xs text-muted">{a.space.floor.building.code} · {a.space.floor.name}</TD>
                  <TD className="text-right">{formatArea(a.allocatedArea)}</TD>
                  <TD className="text-xs">{titleCase(a.rentalType)}</TD>
                  <TD className="text-right">{a.monthlyRentMinor ? formatMoney(a.monthlyRentMinor, a.currency) : "—"}</TD>
                  <TD className="text-xs text-muted">{formatDate(a.fromDate)} → {a.toDate ? formatDate(a.toDate) : "open"}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      ) : (
        <EmptyState icon={LayoutGrid} title="No spaces allocated" description="Once your lease is active, your spaces appear here." />
      )}
    </div>
  );
}
