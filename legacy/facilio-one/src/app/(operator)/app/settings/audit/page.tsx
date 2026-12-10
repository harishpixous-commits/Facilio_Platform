import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireOperator } from "@/lib/auth/context";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/utils";
import { titleCase } from "@/lib/enums";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { ScrollText } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Audit log" };

export default async function AuditPage() {
  const op = await requireOperator();
  if (!op.resolver.hasAny("audit:read") && !op.isPlatform) {
    return <p className="text-sm text-muted">You don&apos;t have access to the audit log.</p>;
  }
  const logs = await prisma.auditLog.findMany({
    where: { OR: [{ operatorOrgId: op.operatorOrgId }, { orgId: op.org.id }] },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { actor: { select: { name: true } } },
  });

  return (
    <div className="space-y-6">
      <Link href="/app/settings" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Settings
      </Link>
      <PageHeader title="Audit log" description="Attributable, immutable record of consequential actions — actor, action, resource, time and reason." />

      {logs.length ? (
        <Card>
          <CardContent className="p-0">
            <Table>
              <THead>
                <TR><TH>When</TH><TH>Actor</TH><TH>Action</TH><TH>Resource</TH><TH>Reason</TH></TR>
              </THead>
              <TBody>
                {logs.map((l) => (
                  <TR key={l.id}>
                    <TD className="whitespace-nowrap text-xs text-muted">{formatDateTime(l.createdAt)}</TD>
                    <TD className="text-sm">{l.actor?.name ?? "System"}</TD>
                    <TD><Badge tone="neutral">{l.action}</Badge></TD>
                    <TD className="text-xs text-muted">{titleCase(l.resourceType)}{l.resourceId ? ` · ${l.resourceId.slice(0, 8)}` : ""}</TD>
                    <TD className="text-xs text-muted">{l.reason ?? "—"}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        <EmptyState icon={ScrollText} title="No audit entries yet" description="Actions like property creation, approvals and logins will appear here." />
      )}
    </div>
  );
}
