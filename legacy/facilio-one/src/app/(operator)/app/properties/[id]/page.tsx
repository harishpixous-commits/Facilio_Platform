import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, LayoutGrid, Receipt, Layers, AlertTriangle, FileCheck2, Puzzle } from "lucide-react";
import { requireOperator } from "@/lib/auth/context";
import { getPropertyDetail } from "@/lib/properties/queries";
import { resolveConfigForProperty } from "@/lib/config/resolver";
import { loadSpacesRaw, buildForest, computeStats } from "@/lib/inventory/queries";
import { formatArea } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AddBuildingDialog } from "@/components/properties/add-building-dialog";

export const dynamic = "force-dynamic";

export default async function PropertyDetailPage({ params }: { params: { id: string } }) {
  const op = await requireOperator();
  const property = await getPropertyDetail(op.operatorOrgId, params.id);
  if (!property) notFound();

  const [config, raw] = await Promise.all([
    resolveConfigForProperty(property.id),
    loadSpacesRaw(op.operatorOrgId, [property.id]),
  ]);
  const stats = computeStats(buildForest(raw));
  const enabledModules = Object.entries(config.modules).filter(([, m]) => m.enabled).length;
  const canManage = op.resolver.canForProperty("building:create", property.id);

  return (
    <div className="space-y-6">
      <Link href="/app/properties" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Properties
      </Link>

      <PageHeader
        title={property.name}
        description={`${property.code} · ${property.propertyType.name} · ${property.currency} · ${property.timezone}`}
        actions={
          <div className="flex gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link href={`/app/spaces?property=${property.id}`}>
                <LayoutGrid className="h-4 w-4" /> Spaces & 3D
              </Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link href={`/app/rate-cards?property=${property.id}`}>
                <Receipt className="h-4 w-4" /> Rate cards
              </Link>
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap gap-1.5">
        {property.industries.map((i) => (
          <Badge key={i.id} tone={i.isPrimary ? "green" : "neutral"}>
            {i.industryProfile.name}
            {i.isPrimary ? " · primary" : ""}
          </Badge>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MiniStat label="Occupancy" value={`${stats.occupancyPct}%`} />
        <MiniStat label="Available area" value={formatArea(stats.remainingArea)} />
        <MiniStat label="Spaces" value={String(stats.totalSpaces)} />
        <MiniStat label="Modules enabled" value={String(enabledModules)} />
      </div>

      {/* Resolved configuration */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex-row items-center gap-2">
            <Puzzle className="h-4 w-4 text-green" />
            <CardTitle>Resolved configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <Row label="Space term" value={config.terminology["entity.space"] ?? "Space"} />
            <Row label="Tenant term" value={config.terminology["entity.tenant"] ?? "Tenant company"} />
            <Row label="Deposit (months)" value={String(config.rules.depositMonths ?? "—")} />
            <Row label="Escalation %" value={String(config.rules.escalationPct ?? "—")} />
            <Row label="Hold TTL (hrs)" value={String(config.rules.holdTtlHours ?? "—")} />
            <p className="pt-1 text-xs text-muted">
              Merged Global → {property.propertyType.name} → {property.industries.map((i) => i.industryProfile.name).join(" → ")} → Property.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center gap-2">
            <FileCheck2 className="h-4 w-4 text-green" />
            <CardTitle>Required documents</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1.5 text-sm">
              {config.complianceDocs.filter((d) => d.appliesTo === "tenant").map((d) => (
                <li key={d.docType} className="flex items-center gap-2">
                  <span className={`h-1.5 w-1.5 rounded-full ${d.required ? "bg-orange" : "bg-line"}`} />
                  <span className="text-ink">{d.label}</span>
                  {!d.required ? <span className="text-xs text-muted">(optional)</span> : null}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className={config.conflicts.length ? "border-orange/40" : ""}>
          <CardHeader className="flex-row items-center gap-2">
            <AlertTriangle className={`h-4 w-4 ${config.conflicts.length ? "text-orange" : "text-muted"}`} />
            <CardTitle>Config conflicts</CardTitle>
          </CardHeader>
          <CardContent>
            {config.conflicts.length ? (
              <ul className="space-y-2 text-sm">
                {config.conflicts.map((c) => (
                  <li key={c.key} className="rounded-lg border border-orange/30 bg-orange/5 p-2">
                    <p className="font-semibold text-ink">{c.key}</p>
                    <p className="text-xs text-muted">
                      {c.values.map((v) => `${v.source.replace("INDUSTRY:", "")}=${JSON.stringify(v.value)}`).join(" vs ")}
                    </p>
                    <p className="mt-0.5 text-xs text-green">Resolved to {JSON.stringify(config.rules[c.key])} (primary wins).</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">No conflicting rules across industries.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Structure */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-green" />
            <CardTitle>Structure</CardTitle>
          </div>
          {canManage ? <AddBuildingDialog propertyId={property.id} /> : null}
        </CardHeader>
        <CardContent className="space-y-3">
          {property.buildings.length ? (
            property.buildings.map((b) => (
              <div key={b.id} className="rounded-xl border border-line p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-ink">{b.name}</p>
                    <p className="text-xs text-muted">
                      {b.code} · {b._count.floors} floors
                    </p>
                  </div>
                  <Badge tone={b.visibility === "published" ? "green" : "neutral"}>{b.visibility}</Badge>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {b.floors.map((f) => (
                    <Link
                      key={f.id}
                      href={`/app/spaces?property=${property.id}&floor=${f.id}`}
                      className="rounded-lg border border-line bg-paper px-2 py-1 text-xs text-ink hover:border-green hover:text-green"
                    >
                      {f.name} · {f._count.spaces} spaces
                    </Link>
                  ))}
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted">No buildings yet. Add a building to create floors.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-card p-3">
      <div className="text-lg font-bold text-ink">{value}</div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  );
}
function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted">{label}</span>
      <span className="font-medium text-ink">{value}</span>
    </div>
  );
}
