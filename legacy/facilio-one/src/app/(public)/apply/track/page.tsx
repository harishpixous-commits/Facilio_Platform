import { Search } from "lucide-react";
import { trackApplication } from "@/lib/onboarding/queries";
import { titleCase } from "@/lib/enums";
import { formatDateTime } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input } from "@/components/ui/field";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Track application" };

export default async function TrackPage({ searchParams }: { searchParams: { ref?: string; email?: string } }) {
  const ref = searchParams.ref?.trim();
  const email = searchParams.email?.trim();
  const app = ref && email ? await trackApplication(ref, email) : null;
  const searched = !!(ref && email);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink">Track your application</h1>
        <p className="mt-1 text-muted">Enter your reference and the email you applied with.</p>
      </div>

      <Card>
        <CardContent className="p-5">
          <form method="get" className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field label="Reference" htmlFor="ref" className="flex-1">
              <Input id="ref" name="ref" defaultValue={ref} placeholder="APP-XXXXXX" required />
            </Field>
            <Field label="Email" htmlFor="email" className="flex-1">
              <Input id="email" name="email" type="email" defaultValue={email} placeholder="you@company.com" required />
            </Field>
            <Button type="submit"><Search className="h-4 w-4" /> Track</Button>
          </form>
        </CardContent>
      </Card>

      {searched && !app ? (
        <p className="rounded-lg bg-[#fbe6e3] px-3 py-2 text-sm text-status-blocked">No application found for that reference and email.</p>
      ) : null}

      {app ? (
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>{app.companyName}</CardTitle>
            <Badge tone={app.status === "active" ? "green" : app.status === "rejected" ? "red" : "amber"}>{titleCase(app.status)}</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Info label="Reference" value={app.reference} />
              <Info label="Property" value={app.property.name} />
              <Info label="Submitted" value={app.submittedAt ? formatDateTime(app.submittedAt) : "—"} />
              <Info label="Documents" value={`${app.documents.length} uploaded`} />
            </div>
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">Progress</p>
              <div className="space-y-2">
                {app.events.map((e) => (
                  <div key={e.id} className="flex items-start gap-2 text-sm">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-green" />
                    <div>
                      <p className="text-ink">{titleCase(e.type)}{e.toStatus ? ` → ${titleCase(e.toStatus)}` : ""}</p>
                      <p className="text-xs text-muted">{formatDateTime(e.createdAt)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {app.status === "active" ? (
              <p className="rounded-lg bg-mint/50 px-3 py-2 text-sm text-green">Approved! Check your email (Dev Mailbox in development) for the account activation link.</p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted">{label}</p>
      <p className="font-medium text-ink">{value}</p>
    </div>
  );
}
