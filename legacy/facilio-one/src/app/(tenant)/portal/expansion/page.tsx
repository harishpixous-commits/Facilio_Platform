import { requireTenant } from "@/lib/auth/context";
import { prisma } from "@/lib/prisma";
import { getTenantApplications } from "@/lib/tenant/queries";
import { formatDate } from "@/lib/utils";
import { titleCase } from "@/lib/enums";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ExpansionForm } from "@/components/tenant/tenant-client";

export const dynamic = "force-dynamic";
export const metadata = { title: "Expansion" };

export default async function ExpansionPage() {
  const t = await requireTenant();
  const [properties, apps] = await Promise.all([
    prisma.property.findMany({ where: { operatorOrgId: t.operatorOrgId, status: "active" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    getTenantApplications(t.org.id),
  ]);
  const expansions = apps.filter((a) => a.applicationKind !== "new");

  return (
    <div className="space-y-6">
      <PageHeader title="Expansion & renewal" description="Request additional space. The operator reviews it in the leasing pipeline." />

      <Card>
        <CardHeader><CardTitle>Request expansion</CardTitle></CardHeader>
        <CardContent><ExpansionForm properties={properties} /></CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Your requests</CardTitle></CardHeader>
        <CardContent>
          {expansions.length ? (
            <div className="space-y-2">
              {expansions.map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded-lg border border-line p-3">
                  <div>
                    <p className="text-sm font-medium text-ink">{a.reference} · {a.property.name}</p>
                    <p className="text-xs text-muted">{titleCase(a.applicationKind)} · {formatDate(a.createdAt)}</p>
                  </div>
                  <Badge tone={a.status === "active" ? "green" : a.status === "rejected" ? "red" : "amber"}>{titleCase(a.status)}</Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">No expansion requests yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
