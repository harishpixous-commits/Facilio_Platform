import Link from "next/link";
import { ClipboardList, FileText, MapPin } from "lucide-react";
import { requireOperator } from "@/lib/auth/context";
import { listApplications } from "@/lib/leasing/queries";
import { titleCase } from "@/lib/enums";
import { formatDate } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";
export const metadata = { title: "Applications" };

const COLUMNS: { key: string; label: string; statuses: string[]; tone: "neutral" | "amber" | "navy" | "green" | "red" }[] = [
  { key: "new", label: "New", statuses: ["draft", "submitted"], tone: "navy" },
  { key: "review", label: "Under review", statuses: ["document_review", "commercial_review"], tone: "amber" },
  { key: "site", label: "Site visit", statuses: ["site_visit"], tone: "amber" },
  { key: "won", label: "Approved / active", statuses: ["approved", "contract_pending", "signed", "payment_pending", "active"], tone: "green" },
  { key: "closed", label: "Closed", statuses: ["rejected", "expired", "cancelled"], tone: "red" },
];

export default async function ApplicationsPage() {
  const op = await requireOperator();
  const apps = await listApplications(op.operatorOrgId, op.resolver);

  return (
    <div className="space-y-6">
      <PageHeader title="Applications" description="Leasing pipeline. Review documents and commercials, then approve to register the tenant." />

      {apps.length ? (
        <div className="grid gap-3 lg:grid-cols-5">
          {COLUMNS.map((col) => {
            const items = apps.filter((a) => col.statuses.includes(a.status));
            return (
              <div key={col.key} className="rounded-2xl border border-line bg-paper/40 p-2.5">
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-xs font-bold uppercase tracking-wide text-muted">{col.label}</span>
                  <Badge tone={col.tone}>{items.length}</Badge>
                </div>
                <div className="space-y-2">
                  {items.map((a) => (
                    <Link key={a.id} href={`/app/applications/${a.id}`} className="block rounded-xl border border-line bg-card p-3 shadow-card transition hover:border-green/40">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-ink">{a.companyName}</p>
                        {a.applicationKind !== "new" ? <Badge tone="orange">{titleCase(a.applicationKind)}</Badge> : null}
                      </div>
                      <p className="mt-0.5 text-xs text-muted">{a.reference}</p>
                      <p className="mt-1.5 flex items-center gap-1 text-xs text-muted"><MapPin className="h-3 w-3" /> {a.property.name}</p>
                      <div className="mt-2 flex items-center gap-2 text-[11px] text-muted">
                        <span className="inline-flex items-center gap-1"><FileText className="h-3 w-3" /> {a._count.documents}</span>
                        <span>· {a._count.spaceRequests} space(s)</span>
                        <span className="ml-auto">{formatDate(a.updatedAt)}</span>
                      </div>
                    </Link>
                  ))}
                  {!items.length ? <p className="px-1 py-4 text-center text-xs text-muted">—</p> : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState icon={ClipboardList} title="No applications yet" description="Applications submitted through public onboarding appear here in the pipeline." />
      )}
    </div>
  );
}
