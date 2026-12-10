import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import { requireOperator } from "@/lib/auth/context";
import { prisma } from "@/lib/prisma";
import { accessiblePropertyIds } from "@/lib/inventory/queries";
import { loadInventoryModel } from "@/lib/inventory/viewer-data";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { InventoryExplorer } from "@/components/inventory/inventory-explorer";

export const dynamic = "force-dynamic";
export const metadata = { title: "Spaces & 3D" };

export default async function SpacesPage({ searchParams }: { searchParams: { property?: string; floor?: string } }) {
  const op = await requireOperator();
  const propIds = await accessiblePropertyIds(op.operatorOrgId, op.resolver, "space:read");

  if (!propIds.length) {
    return (
      <div className="space-y-6">
        <PageHeader title="Spaces & 3D" description="Visual inventory across the 3D scene, 2D plan and list." />
        <EmptyState
          icon={LayoutGrid}
          title="No properties yet"
          description="Create a property with buildings and floors to manage spaces."
          action={
            <Button asChild>
              <Link href="/app/properties/new">Create a property</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const properties = await prisma.property.findMany({
    where: { operatorOrgId: op.operatorOrgId, id: { in: propIds } },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true },
  });

  const selectedId = searchParams.property && propIds.includes(searchParams.property) ? searchParams.property : properties[0].id;
  const [model, spaceTypes] = await Promise.all([
    loadInventoryModel(op.operatorOrgId, selectedId),
    prisma.spaceType.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const canManage = op.resolver.canForProperty("space:update", selectedId) || op.resolver.can("space:create");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Spaces & 3D"
        description="Synchronised 3D scene, 2D floor plan and list. Selection stays in sync across all three."
      />
      <InventoryExplorer
        model={model}
        properties={properties}
        canManage={canManage}
        spaceTypes={spaceTypes}
        initialFloorId={searchParams.floor}
      />
    </div>
  );
}
