import Link from "next/link";
import { Building2, Plus, MapPin } from "lucide-react";
import { requireOperator } from "@/lib/auth/context";
import { accessiblePropertyIds } from "@/lib/inventory/queries";
import { listPropertiesWithStats } from "@/lib/properties/queries";
import { parseJson } from "@/lib/json";
import { formatArea } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";
export const metadata = { title: "Properties" };

export default async function PropertiesPage() {
  const op = await requireOperator();
  const propIds = await accessiblePropertyIds(op.operatorOrgId, op.resolver, "property:read");
  const properties = await listPropertiesWithStats(op.operatorOrgId, propIds);
  const canCreate = op.resolver.can("property:create");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Properties"
        description="Every property runs on the same core — property type and industries drive its configuration."
        actions={
          canCreate ? (
            <Button asChild>
              <Link href="/app/properties/new">
                <Plus className="h-4 w-4" /> New property
              </Link>
            </Button>
          ) : null
        }
      />

      {properties.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {properties.map((p) => {
            const address = parseJson<{ city?: string }>(p.address as string | null, {});
            return (
              <Link
                key={p.id}
                href={`/app/properties/${p.id}`}
                className="group rounded-2xl border border-line bg-card p-5 shadow-card transition hover:border-green/40 hover:shadow-float"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-mint/60 text-green">
                        <Building2 className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-bold text-ink">{p.name}</h3>
                        <p className="text-xs text-muted">
                          {p.code} · {p.propertyType.name}
                        </p>
                      </div>
                    </div>
                  </div>
                  <Badge tone="neutral">{p.currency}</Badge>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {p.industries.map((i) => (
                    <Badge key={i.id} tone={i.isPrimary ? "green" : "neutral"}>
                      {i.industryProfile.name}
                      {i.isPrimary ? " ·  primary" : ""}
                    </Badge>
                  ))}
                </div>

                {address.city ? (
                  <p className="mt-3 flex items-center gap-1 text-xs text-muted">
                    <MapPin className="h-3.5 w-3.5" /> {address.city}
                  </p>
                ) : null}

                <div className="mt-4">
                  <div className="mb-1 flex items-center justify-between text-xs text-muted">
                    <span>Occupancy</span>
                    <span className="font-semibold text-ink">{p.stats.occupancyPct}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-paper">
                    <div className="h-full rounded-full bg-green" style={{ width: `${p.stats.occupancyPct}%` }} />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3 text-center">
                  <Stat label="Buildings" value={p._count.buildings} />
                  <Stat label="Spaces" value={p._count.spaces} />
                  <Stat label="Available" value={formatArea(p.stats.remainingArea)} small />
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={Building2}
          title="No properties yet"
          description="Create your first property, pick its type and industries, then add buildings, floors and spaces."
          action={
            canCreate ? (
              <Button asChild>
                <Link href="/app/properties/new">
                  <Plus className="h-4 w-4" /> New property
                </Link>
              </Button>
            ) : null
          }
        />
      )}
    </div>
  );
}

function Stat({ label, value, small }: { label: string; value: React.ReactNode; small?: boolean }) {
  return (
    <div>
      <div className={small ? "text-xs font-bold text-ink" : "text-lg font-bold text-ink"}>{value}</div>
      <div className="text-[11px] text-muted">{label}</div>
    </div>
  );
}
