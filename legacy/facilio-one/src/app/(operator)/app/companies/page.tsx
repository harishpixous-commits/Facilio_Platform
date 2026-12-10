import Link from "next/link";
import { Users } from "lucide-react";
import { requireOperator } from "@/lib/auth/context";
import { listCompanies } from "@/lib/companies/queries";
import { formatArea, formatDate } from "@/lib/utils";
import { formatMoney, formatMoneyCompact } from "@/lib/money";
import { titleCase } from "@/lib/enums";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Card } from "@/components/ui/card";

export const dynamic = "force-dynamic";
export const metadata = { title: "Companies" };

export default async function CompaniesPage() {
  const op = await requireOperator();
  if (!op.resolver.can("company_directory:read") && !op.isPlatform) {
    return <p className="text-sm text-muted">You don&apos;t have access to the companies directory.</p>;
  }
  const companies = await listCompanies(op.operatorOrgId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Companies"
        description="Every registered tenant company with its allocation, rent, approved lease dates and rent forecast."
      />

      {companies.length ? (
        <Card>
          <Table>
            <THead>
              <TR>
                <TH>Company</TH>
                <TH>Property</TH>
                <TH className="text-right">Allocated</TH>
                <TH>Rental</TH>
                <TH className="text-right">Monthly rent</TH>
                <TH>Approved lease</TH>
                <TH className="text-right">12-mo</TH>
                <TH className="text-right">24-mo</TH>
                <TH>Parking</TH>
                <TH>Invoices</TH>
                <TH>Expansion</TH>
              </TR>
            </THead>
            <TBody>
              {companies.map((c) => (
                <TR key={c.id} className="hover:bg-paper">
                  <TD>
                    <Link href={`/app/companies/${c.id}`} className="font-medium text-ink hover:text-green">
                      {c.name}
                    </Link>
                    <div className="text-xs text-muted">{c.allocations} allocation(s)</div>
                  </TD>
                  <TD className="text-xs text-muted">{c.properties.join(", ") || "—"}</TD>
                  <TD className="text-right">{formatArea(c.totalArea)}</TD>
                  <TD className="text-xs">{titleCase(c.rentalType)}</TD>
                  <TD className="text-right font-medium">{c.totalMonthlyMinor ? formatMoney(c.totalMonthlyMinor, c.currency) : "—"}</TD>
                  <TD className="text-xs text-muted">
                    {c.leaseFrom ? `${formatDate(c.leaseFrom)} → ${c.leaseTo ? formatDate(c.leaseTo) : "open"}` : "—"}
                  </TD>
                  <TD className="text-right text-sm">{c.forecast12Minor ? formatMoneyCompact(c.forecast12Minor, c.currency) : "—"}</TD>
                  <TD className="text-right text-sm">{c.forecast24Minor ? formatMoneyCompact(c.forecast24Minor, c.currency) : "—"}</TD>
                  <TD><Badge tone="neutral">Phase 2</Badge></TD>
                  <TD><Badge tone="neutral">Phase 2</Badge></TD>
                  <TD>{c.expansionRequests ? <Badge tone="orange">{c.expansionRequests}</Badge> : <span className="text-xs text-muted">—</span>}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      ) : (
        <EmptyState
          icon={Users}
          title="No registered companies yet"
          description="Approve an application to register a tenant company. It will appear here with its allocation and forecast."
        />
      )}
      <p className="text-xs text-muted">Parking allocation and invoice/payment status are shown as Phase-2 placeholders and become live when those modules ship.</p>
    </div>
  );
}
