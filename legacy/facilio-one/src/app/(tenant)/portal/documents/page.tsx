import { FileText } from "lucide-react";
import { requireTenant } from "@/lib/auth/context";
import { getTenantDocuments } from "@/lib/tenant/queries";
import { formatDate } from "@/lib/utils";
import { titleCase } from "@/lib/enums";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";

export const dynamic = "force-dynamic";
export const metadata = { title: "Documents" };

export default async function TenantDocumentsPage() {
  const t = await requireTenant();
  const docs = await getTenantDocuments(t.org.id);

  return (
    <div className="space-y-6">
      <PageHeader title="Documents" description="KYC and company documents on file with the operator, and their review status." />
      {docs.length ? (
        <Card>
          <Table>
            <THead><TR><TH>Document</TH><TH>File</TH><TH>Reference</TH><TH>Status</TH><TH>Uploaded</TH></TR></THead>
            <TBody>
              {docs.map((d) => (
                <TR key={d.id}>
                  <TD className="font-medium text-ink">{titleCase(d.docType)}</TD>
                  <TD className="text-xs text-muted">{d.storedDocument.fileName}</TD>
                  <TD className="text-xs text-muted">{d.application.reference}</TD>
                  <TD><Badge tone={d.reviewStatus === "approved" ? "green" : d.reviewStatus === "rejected" ? "red" : "amber"}>{titleCase(d.reviewStatus)}</Badge></TD>
                  <TD className="text-xs text-muted">{formatDate(d.createdAt)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      ) : (
        <EmptyState icon={FileText} title="No documents yet" description="Documents submitted with your application appear here." />
      )}
    </div>
  );
}
