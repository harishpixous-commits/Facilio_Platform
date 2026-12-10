import Link from "next/link";
import { ArrowLeft, Layers } from "lucide-react";
import { requireOperator } from "@/lib/auth/context";
import { prisma } from "@/lib/prisma";
import { parseJsonOrNull } from "@/lib/json";
import { titleCase } from "@/lib/enums";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";
export const metadata = { title: "Configuration" };

export default async function ConfigPage() {
  const op = await requireOperator();
  if (!op.resolver.hasAny("config:read") && !op.isPlatform) {
    return <p className="text-sm text-muted">You don&apos;t have access to configuration.</p>;
  }

  const [globalProfile, types, industries, profileCounts] = await Promise.all([
    prisma.configProfile.findFirst({ where: { level: "GLOBAL", status: "published" }, include: { rules: true, complianceDocs: true, terminology: true } }),
    prisma.propertyType.findMany({ orderBy: { name: "asc" } }),
    prisma.industryProfile.findMany({ orderBy: { name: "asc" } }),
    prisma.configProfile.groupBy({ by: ["level"], _count: true }),
  ]);

  const countByLevel = new Map(profileCounts.map((p) => [p.level, p._count]));

  return (
    <div className="space-y-6">
      <Link href="/app/settings" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Settings
      </Link>
      <PageHeader title="Configuration" description="Behaviour is data-driven and inherited, not hard-coded per vertical." />

      <Card>
        <CardHeader className="flex-row items-center gap-2"><Layers className="h-4 w-4 text-green" /><CardTitle>Inheritance chain</CardTitle></CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {["GLOBAL", "PROPERTY_TYPE", "INDUSTRY", "PROPERTY"].map((lvl, i) => (
              <span key={lvl} className="flex items-center gap-2">
                <span className="rounded-lg border border-line bg-paper px-2.5 py-1 font-medium text-ink">
                  {titleCase(lvl)} <span className="text-muted">({countByLevel.get(lvl) ?? 0})</span>
                </span>
                {i < 3 ? <span className="text-orange">→</span> : null}
              </span>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">Later layers override earlier ones; the primary industry wins conflicts. Overrides are versioned and reversible.</p>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Global rule defaults</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {(globalProfile?.rules ?? []).map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-lg border border-line px-2.5 py-1.5">
                  <span className="text-muted">{r.key}</span>
                  <span className="font-semibold text-ink">{String(parseJsonOrNull(r.value))}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Default required documents</CardTitle></CardHeader>
          <CardContent>
            <ul className="space-y-1.5 text-sm">
              {(globalProfile?.complianceDocs ?? []).map((d) => (
                <li key={d.id} className="flex items-center gap-2">
                  <span className={`h-1.5 w-1.5 rounded-full ${d.required ? "bg-orange" : "bg-line"}`} />
                  <span className="text-ink">{d.label}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Property types ({types.length})</CardTitle></CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-1.5">
              {types.map((t) => <Badge key={t.id} tone="neutral">{t.name}</Badge>)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Industry profiles ({industries.length})</CardTitle></CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-1.5">
              {industries.map((i) => <Badge key={i.id} tone="neutral">{i.name}</Badge>)}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
