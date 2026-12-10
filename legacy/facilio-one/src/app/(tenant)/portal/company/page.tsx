import { requireTenant } from "@/lib/auth/context";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CompanyForm } from "@/components/tenant/tenant-client";

export const dynamic = "force-dynamic";
export const metadata = { title: "Company profile" };

export default async function CompanyPage() {
  const t = await requireTenant();
  const org = await prisma.org.findUnique({ where: { id: t.org.id } });
  const canEdit = t.resolver.hasAny("tenant_company:update");

  return (
    <div className="space-y-6">
      <PageHeader title="Company profile" description="Your company's details on file with the operator." actions={<Badge tone={org?.status === "active" ? "green" : "neutral"}>{org?.status}</Badge>} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Details</CardTitle></CardHeader>
          <CardContent>
            {canEdit ? (
              <CompanyForm legalName={org?.legalName} gstNumber={org?.gstNumber} panNumber={org?.panNumber} />
            ) : (
              <dl className="space-y-2 text-sm">
                <Row label="Name" value={org?.name} />
                <Row label="Legal entity" value={org?.legalName} />
                <Row label="GST" value={org?.gstNumber} />
                <Row label="PAN" value={org?.panNumber} />
              </dl>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium text-ink">{value || "—"}</dd>
    </div>
  );
}
