import Link from "next/link";
import { Receipt, Plus } from "lucide-react";
import { requireOperator } from "@/lib/auth/context";
import { prisma } from "@/lib/prisma";
import { accessiblePropertyIds } from "@/lib/inventory/queries";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { titleCase } from "@/lib/enums";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/field";
import { PublishToggle } from "@/components/pricing/publish-toggle";

export const dynamic = "force-dynamic";
export const metadata = { title: "Rate cards" };

export default async function RateCardsPage({ searchParams }: { searchParams: { property?: string } }) {
  const op = await requireOperator();
  const propIds = await accessiblePropertyIds(op.operatorOrgId, op.resolver, "rate_card:read");
  const properties = await prisma.property.findMany({
    where: { operatorOrgId: op.operatorOrgId, id: { in: propIds } },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true },
  });

  if (!properties.length) {
    return (
      <div className="space-y-6">
        <PageHeader title="Rate cards" description="Versioned pricing per property, building, floor, zone or space type." />
        <EmptyState icon={Receipt} title="No properties yet" description="Create a property first, then publish a rate card." />
      </div>
    );
  }

  const selectedId = searchParams.property && propIds.includes(searchParams.property) ? searchParams.property : properties[0].id;
  const cards = await prisma.rateCard.findMany({
    where: { operatorOrgId: op.operatorOrgId, propertyId: selectedId },
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    include: { items: { orderBy: { order: "asc" } } },
  });
  const canCreate = op.resolver.canForProperty("rate_card:create", selectedId) || op.resolver.can("rate_card:create");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rate cards"
        description="Versioned, effective-dated pricing. The active card prices onboarding estimates and space rents."
        actions={
          canCreate ? (
            <Button asChild>
              <Link href={`/app/rate-cards/new?property=${selectedId}`}>
                <Plus className="h-4 w-4" /> New rate card
              </Link>
            </Button>
          ) : null
        }
      />

      <div className="flex flex-wrap gap-2">
        {properties.map((p) => (
          <Link
            key={p.id}
            href={`/app/rate-cards?property=${p.id}`}
            className={`rounded-full border px-3 py-1 text-sm ${p.id === selectedId ? "border-green bg-mint/60 text-green" : "border-line text-muted hover:text-ink"}`}
          >
            {p.name}
          </Link>
        ))}
      </div>

      {cards.length ? (
        <div className="space-y-3">
          {cards.map((c) => (
            <Card key={c.id}>
              <CardContent className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-ink">{c.name}</h3>
                      {c.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="neutral">{titleCase(c.status)}</Badge>}
                    </div>
                    <p className="mt-0.5 text-xs text-muted">
                      Scope: {titleCase(c.scopeType)} · {c.currency} · effective {formatDate(c.effectiveFrom)} · v{c.version}
                    </p>
                  </div>
                  <PublishToggle cardId={c.id} active={c.isActive} />
                </div>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs uppercase tracking-wide text-muted">
                        <th className="py-1.5 pr-3">Charge</th>
                        <th className="py-1.5 pr-3">Amount</th>
                        <th className="py-1.5 pr-3">Per</th>
                        <th className="py-1.5 pr-3">GST</th>
                        <th className="py-1.5 pr-3">Escalation</th>
                      </tr>
                    </thead>
                    <tbody>
                      {c.items.map((it) => (
                        <tr key={it.id} className="border-t border-line">
                          <td className="py-1.5 pr-3 text-ink">{it.label || titleCase(it.chargeType)}</td>
                          <td className="py-1.5 pr-3 font-medium text-ink">{formatMoney(it.amountMinor, c.currency)}</td>
                          <td className="py-1.5 pr-3 text-muted">{it.unit} / {it.period}</td>
                          <td className="py-1.5 pr-3 text-muted">{it.taxRatePct}%{it.taxInclusive ? " incl" : ""}</td>
                          <td className="py-1.5 pr-3 text-muted">{it.escalationPct ? `${it.escalationPct}%/yr` : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Receipt}
          title="No rate cards for this property"
          description="Create a rate card to price spaces and onboarding estimates."
          action={canCreate ? <Button asChild><Link href={`/app/rate-cards/new?property=${selectedId}`}>New rate card</Link></Button> : null}
        />
      )}
    </div>
  );
}
