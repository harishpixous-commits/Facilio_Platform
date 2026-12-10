import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail, ExternalLink, Trash2, Inbox } from "lucide-react";
import { isDevMailboxEnabled, listDevMails } from "@/lib/email/dev-store";
import { clearMailboxAction } from "@/lib/email/actions";
import { timeAgo } from "@/lib/utils";
import { titleCase } from "@/lib/enums";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dev Mailbox" };

export default async function DevMailboxPage() {
  // Hard dev-only guard — this route does not exist in production.
  if (!isDevMailboxEnabled()) notFound();
  const mails = await listDevMails();

  return (
    <div className="mx-auto max-w-3xl px-6 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy text-white">
            <Mail className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-ink">Dev Mailbox</h1>
            <p className="text-xs text-muted">Development only · invitation, verification &amp; reset links land here.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/login" className="text-sm text-green hover:underline">
            Sign in
          </Link>
          {mails.length ? (
            <form action={clearMailboxAction}>
              <Button type="submit" variant="secondary" size="sm">
                <Trash2 className="h-4 w-4" /> Clear
              </Button>
            </form>
          ) : null}
        </div>
      </div>

      {mails.length ? (
        <div className="space-y-3">
          {mails.map((m) => (
            <div key={m.id} className="rounded-2xl border border-line bg-card p-4 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">{m.subject}</p>
                  <p className="text-xs text-muted">
                    To {m.to} · {timeAgo(m.createdAt)}
                  </p>
                </div>
                <Badge tone="neutral">{titleCase(m.category)}</Badge>
              </div>
              {m.actionUrl ? (
                <a
                  href={m.actionUrl}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-green px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-green-soft"
                >
                  Open link <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : null}
              <details className="mt-3">
                <summary className="cursor-pointer text-xs text-muted">Preview email</summary>
                <div className="mt-2 overflow-hidden rounded-lg border border-line" dangerouslySetInnerHTML={{ __html: m.html }} />
              </details>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState icon={Inbox} title="Mailbox empty" description="Trigger an invite, password reset or verification to see links here." />
      )}
    </div>
  );
}
