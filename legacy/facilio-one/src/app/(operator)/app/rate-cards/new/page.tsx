import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireOperator } from "@/lib/auth/context";
import { prisma } from "@/lib/prisma";
import { accessiblePropertyIds } from "@/lib/inventory/queries";
import { PageHeader } from "@/components/ui/page-header";
import { RateCardForm } from "@/components/pricing/rate-card-form";

export const metadata = { title: "New rate card" };

export default async function NewRateCardPage({ searchParams }: { searchParams: { property?: string } }) {
  const op = await requireOperator();
  if (!op.resolver.can("rate_card:create")) {
    return <p className="text-sm text-muted">You don&apos;t have permission to create rate cards.</p>;
  }
  const propIds = await accessiblePropertyIds(op.operatorOrgId, op.resolver, "rate_card:read");
  const properties = await prisma.property.findMany({
    where: { operatorOrgId: op.operatorOrgId, id: { in: propIds } },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true },
  });
  const defaultPropertyId = searchParams.property && propIds.includes(searchParams.property) ? searchParams.property : properties[0]?.id ?? "";

  return (
    <div className="space-y-6">
      <Link href="/app/rate-cards" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Rate cards
      </Link>
      <PageHeader title="New rate card" description="Define charge lines and see a live estimate. Publishing makes it the active card for its scope." />
      <RateCardForm properties={properties} defaultPropertyId={defaultPropertyId} />
    </div>
  );
}
