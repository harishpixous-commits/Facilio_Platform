import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireOperator } from "@/lib/auth/context";
import { prisma } from "@/lib/prisma";
import { formatDate, initials } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { InviteUserForm, RevokeInviteButton } from "@/components/settings/settings-client";

export const dynamic = "force-dynamic";
export const metadata = { title: "Users & invites" };

export default async function UsersSettingsPage() {
  const op = await requireOperator();
  const canInvite = op.resolver.can("user:invite");

  const [members, invites, roles] = await Promise.all([
    prisma.membership.findMany({
      where: { orgId: op.org.id },
      include: { user: true, roles: { include: { role: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.invitation.findMany({ where: { orgId: op.org.id, status: "pending" }, include: { role: true }, orderBy: { createdAt: "desc" } }),
    prisma.role.findMany({ where: { isSystem: true, portal: { in: ["OPERATOR", "PLATFORM"] } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <div className="space-y-6">
      <Link href="/app/settings" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Settings
      </Link>
      <PageHeader title="Users & invites" description="Operator staff and their scoped roles. Invitations are activated via the emailed link (Dev Mailbox in development)." />

      {canInvite ? (
        <Card>
          <CardHeader><CardTitle>Invite a team member</CardTitle></CardHeader>
          <CardContent><InviteUserForm roles={roles} /></CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader><CardTitle>Team ({members.length})</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <THead>
              <TR><TH>User</TH><TH>Roles</TH><TH>Status</TH><TH>Joined</TH></TR>
            </THead>
            <TBody>
              {members.map((m) => (
                <TR key={m.id}>
                  <TD>
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">{initials(m.user.name)}</span>
                      <div>
                        <p className="font-medium text-ink">{m.user.name}</p>
                        <p className="text-xs text-muted">{m.user.email}</p>
                      </div>
                    </div>
                  </TD>
                  <TD className="text-xs">{m.roles.map((r) => r.role.name).join(", ") || "—"}</TD>
                  <TD><Badge tone={m.status === "active" ? "green" : "neutral"}>{m.status}</Badge></TD>
                  <TD className="text-xs text-muted">{formatDate(m.createdAt)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </CardContent>
      </Card>

      {invites.length ? (
        <Card>
          <CardHeader><CardTitle>Pending invitations ({invites.length})</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <THead><TR><TH>Email</TH><TH>Role</TH><TH>Expires</TH><TH></TH></TR></THead>
              <TBody>
                {invites.map((inv) => (
                  <TR key={inv.id}>
                    <TD className="font-medium text-ink">{inv.email}</TD>
                    <TD className="text-xs">{inv.role.name}</TD>
                    <TD className="text-xs text-muted">{formatDate(inv.expiresAt)}</TD>
                    <TD className="text-right">{canInvite ? <RevokeInviteButton id={inv.id} /> : null}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
