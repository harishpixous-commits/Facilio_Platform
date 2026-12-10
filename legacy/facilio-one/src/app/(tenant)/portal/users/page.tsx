import { requireTenant } from "@/lib/auth/context";
import { prisma } from "@/lib/prisma";
import { getTenantMembers } from "@/lib/tenant/queries";
import { formatDate, initials } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { InviteTenantUserForm } from "@/components/tenant/tenant-client";

export const dynamic = "force-dynamic";
export const metadata = { title: "Users & roles" };

export default async function TenantUsersPage() {
  const t = await requireTenant();
  const canInvite = t.resolver.hasAny("user:invite");
  const [members, roles, invites] = await Promise.all([
    getTenantMembers(t.org.id),
    prisma.role.findMany({ where: { isSystem: true, portal: "TENANT" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.invitation.findMany({ where: { orgId: t.org.id, status: "pending" }, include: { role: true }, orderBy: { createdAt: "desc" } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title="Users & roles" description="Invite colleagues with scoped roles — finance, facilities, parking, occupants or read-only viewers." />

      {canInvite ? (
        <Card>
          <CardHeader><CardTitle>Invite a user</CardTitle></CardHeader>
          <CardContent><InviteTenantUserForm roles={roles} /></CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader><CardTitle>Team ({members.length})</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <THead><TR><TH>User</TH><TH>Roles</TH><TH>Joined</TH></TR></THead>
            <TBody>
              {members.map((m) => (
                <TR key={m.id}>
                  <TD>
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">{initials(m.user.name)}</span>
                      <div><p className="font-medium text-ink">{m.user.name}</p><p className="text-xs text-muted">{m.user.email}</p></div>
                    </div>
                  </TD>
                  <TD className="text-xs">{m.roles.map((r) => r.role.name).join(", ") || "—"}</TD>
                  <TD className="text-xs text-muted">{formatDate(m.createdAt)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </CardContent>
      </Card>

      {invites.length ? (
        <Card>
          <CardHeader><CardTitle>Pending invitations</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2">
              {invites.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between rounded-lg border border-line p-2.5 text-sm">
                  <span className="font-medium text-ink">{inv.email}</span>
                  <Badge tone="amber">{inv.role.name}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
