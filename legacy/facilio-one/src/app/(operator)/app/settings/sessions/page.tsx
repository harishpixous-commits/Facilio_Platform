import Link from "next/link";
import { ArrowLeft, MonitorSmartphone } from "lucide-react";
import { requireUser } from "@/lib/auth/context";
import { listUserSessions } from "@/lib/auth/session";
import { formatDateTime, timeAgo } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { RevokeSessionButton, RevokeOthersButton } from "@/components/settings/settings-client";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sessions & devices" };

export default async function SessionsPage() {
  const ctx = await requireUser();
  const sessions = await listUserSessions(ctx.user.id);

  return (
    <div className="space-y-6">
      <Link href="/app/settings" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Settings
      </Link>
      <PageHeader
        title="Sessions & devices"
        description="Every active sign-in for your account. Sessions are revocable and expire on idle timeout."
        actions={sessions.length > 1 ? <RevokeOthersButton /> : undefined}
      />

      <Card>
        <CardContent className="p-0">
          <Table>
            <THead>
              <TR><TH>Device</TH><TH>IP</TH><TH>Last active</TH><TH>Expires</TH><TH></TH></TR>
            </THead>
            <TBody>
              {sessions.map((s) => (
                <TR key={s.id}>
                  <TD>
                    <div className="flex items-center gap-2">
                      <MonitorSmartphone className="h-4 w-4 text-muted" />
                      <span className="font-medium text-ink">{s.device ?? "Unknown"}</span>
                    </div>
                  </TD>
                  <TD className="text-xs text-muted">{s.ip ?? "—"}</TD>
                  <TD className="text-xs text-muted">{timeAgo(s.lastSeenAt)}</TD>
                  <TD className="text-xs text-muted">{formatDateTime(s.expiresAt)}</TD>
                  <TD className="text-right"><RevokeSessionButton id={s.id} current={s.id === ctx.sessionId} /></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
