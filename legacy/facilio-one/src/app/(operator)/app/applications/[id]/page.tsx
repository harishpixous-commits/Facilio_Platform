import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, FileText, StickyNote, Clock, Download } from "lucide-react";
import { requireOperator } from "@/lib/auth/context";
import { getApplicationDetail } from "@/lib/leasing/queries";
import { signDownloadUrl } from "@/lib/storage";
import { parseJsonOrNull } from "@/lib/json";
import { formatArea, formatDate, formatDateTime } from "@/lib/utils";
import { formatMoney } from "@/lib/money";
import { titleCase } from "@/lib/enums";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ApplicationWorkflow, DocumentReview, NoteForm } from "@/components/leasing/application-client";

export const dynamic = "force-dynamic";

export default async function ApplicationDetailPage({ params }: { params: { id: string } }) {
  const op = await requireOperator();
  const detail = await getApplicationDetail(op.operatorOrgId, params.id);
  if (!detail) notFound();
  const { app, authorName } = detail;
  const canApprove = op.resolver.canForProperty("application:approve", app.propertyId) || op.resolver.can("application:approve");
  const estimate = parseJsonOrNull<{ monthlyTotalMinor?: number; firstInvoiceTotalMinor?: number; forecast12Minor?: number }>(app.estimateSnapshot as string | null);

  return (
    <div className="space-y-6">
      <Link href="/app/applications" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Applications
      </Link>

      <PageHeader
        title={app.companyName}
        description={`${app.reference} · ${app.property.name} · submitted ${formatDate(app.submittedAt ?? app.createdAt)}`}
        actions={
          <div className="flex items-center gap-2">
            {app.applicationKind !== "new" ? <Badge tone="orange">{titleCase(app.applicationKind)}</Badge> : null}
            <Badge tone={app.status === "active" ? "green" : app.status === "rejected" ? "red" : "amber"}>{titleCase(app.status)}</Badge>
          </div>
        }
      />

      <Card>
        <CardContent className="p-4">
          <ApplicationWorkflow appId={app.id} status={app.status} canApprove={canApprove} registered={!!app.tenantOrgId} />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>Company & requirements</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-sm">
              <Info label="Legal entity" value={app.legalEntityName ?? "—"} />
              <Info label="Headcount" value={app.headcount ? String(app.headcount) : "—"} />
              <Info label="Contact" value={app.contactName} />
              <Info label="Email" value={app.contactEmail} />
              <Info label="Phone" value={app.contactPhone ?? "—"} />
              <Info label="Rental" value={`${titleCase(app.rentalType)}${app.termMonths ? ` · ${app.termMonths} mo` : ""}`} />
              <Info label="Move-in" value={app.moveInDate ? formatDate(app.moveInDate) : "—"} />
              <Info label="Needs" value={[app.parkingNeeded && "Parking", app.utilitiesNeeded && "Utilities", app.fitoutNeeded && "Fit-out"].filter(Boolean).join(", ") || "—"} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center gap-2"><Building2 className="h-4 w-4 text-green" /><CardTitle>Requested spaces</CardTitle></CardHeader>
            <CardContent>
              {app.spaceRequests.length ? (
                <div className="space-y-2">
                  {app.spaceRequests.map((r) => (
                    <div key={r.id} className="flex items-center justify-between rounded-lg border border-line p-2.5 text-sm">
                      <div>
                        <p className="font-medium text-ink">{r.space ? r.space.name : "Custom area"}</p>
                        <p className="text-xs text-muted">
                          {r.space ? `${r.space.floor.building.code} · ${r.space.floor.name}` : "No specific space"}
                          {r.customArea ? " · custom sq ft" : ""}
                        </p>
                      </div>
                      <span className="font-medium text-ink">{formatArea(r.requestedArea ?? r.space?.chargeableArea ?? 0)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted">No specific spaces requested.</p>
              )}
            </CardContent>
          </Card>

          {estimate ? (
            <Card>
              <CardHeader><CardTitle>Estimate at submission</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-3 gap-3 text-sm">
                <Info label="Monthly" value={estimate.monthlyTotalMinor ? formatMoney(estimate.monthlyTotalMinor) : "—"} />
                <Info label="First invoice" value={estimate.firstInvoiceTotalMinor ? formatMoney(estimate.firstInvoiceTotalMinor) : "—"} />
                <Info label="12-month" value={estimate.forecast12Minor ? formatMoney(estimate.forecast12Minor) : "—"} />
              </CardContent>
            </Card>
          ) : null}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row items-center gap-2"><FileText className="h-4 w-4 text-green" /><CardTitle>KYC documents</CardTitle></CardHeader>
            <CardContent>
              {app.documents.length ? (
                <div className="space-y-2">
                  {app.documents.map((d) => (
                    <div key={d.id} className="rounded-lg border border-line p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-medium text-ink">{titleCase(d.docType)}</p>
                        <a href={signDownloadUrl(d.storedDocument.storageKey)} target="_blank" className="text-muted hover:text-green" title="Download">
                          <Download className="h-4 w-4" />
                        </a>
                      </div>
                      <p className="truncate text-xs text-muted">{d.storedDocument.fileName}</p>
                      <div className="mt-1.5"><DocumentReview docId={d.id} status={d.reviewStatus} /></div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted">No documents uploaded.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center gap-2"><StickyNote className="h-4 w-4 text-green" /><CardTitle>Notes</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <NoteForm appId={app.id} />
              <div className="space-y-2">
                {app.appNotes.map((n) => (
                  <div key={n.id} className="rounded-lg bg-paper/60 p-2.5 text-sm">
                    <p className="text-ink">{n.body}</p>
                    <p className="mt-1 text-xs text-muted">{n.authorUserId ? authorName.get(n.authorUserId) ?? "User" : "System"} · {formatDateTime(n.createdAt)}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center gap-2"><Clock className="h-4 w-4 text-green" /><CardTitle>Timeline</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2">
                {app.events.map((e) => (
                  <div key={e.id} className="flex items-start gap-2 text-xs">
                    <span className="mt-1 h-1.5 w-1.5 rounded-full bg-green" />
                    <div>
                      <p className="text-ink">{titleCase(e.type)}{e.toStatus ? ` → ${titleCase(e.toStatus)}` : ""}</p>
                      <p className="text-muted">{formatDateTime(e.createdAt)}</p>
                    </div>
                  </div>
                ))}
                {!app.events.length ? <p className="text-sm text-muted">No events yet.</p> : null}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted">{label}</p>
      <p className="font-medium text-ink">{value}</p>
    </div>
  );
}
