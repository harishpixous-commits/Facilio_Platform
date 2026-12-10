import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireOperator } from "@/lib/auth/context";
import { prisma } from "@/lib/prisma";
import { titleCase } from "@/lib/enums";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";
export const metadata = { title: "Roles & permissions" };

const PORTALS = ["PLATFORM", "OPERATOR", "TENANT", "FIELD"];

export default async function RolesPage() {
  const op = await requireOperator();
  if (!op.resolver.hasAny("role:read") && !op.isPlatform) {
    return <p className="text-sm text-muted">You don&apos;t have access to roles.</p>;
  }
  const roles = await prisma.role.findMany({
    where: { isSystem: true },
    include: { permissions: { include: { permission: true } }, _count: { select: { permissions: true } } },
    orderBy: { name: "asc" },
  });

  return (
    <div className="space-y-6">
      <Link href="/app/settings" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Settings
      </Link>
      <PageHeader title="Roles & permissions" description="RBAC is data-driven: permissions are (resource, action) rows bundled into roles, applied within a scope. Custom roles are supported." />

      {PORTALS.map((portal) => {
        const list = roles.filter((r) => r.portal === portal);
        if (!list.length) return null;
        return (
          <div key={portal}>
            <h2 className="mb-2 text-xs font-bold uppercase tracking-widest text-muted">{titleCase(portal)} portal</h2>
            <div className="grid gap-3 lg:grid-cols-2">
              {list.map((r) => (
                <Card key={r.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-ink">{r.name}</h3>
                      <Badge tone="neutral">{r._count.permissions} perms</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted">{r.description}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {r.permissions.slice(0, 14).map((p) => (
                        <span key={p.permission.id} className="rounded border border-line bg-paper px-1.5 py-0.5 text-[10px] text-muted">
                          {p.permission.resource}:{p.permission.action}
                        </span>
                      ))}
                      {r.permissions.length > 14 ? <span className="text-[10px] text-muted">+{r.permissions.length - 14} more</span> : null}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
