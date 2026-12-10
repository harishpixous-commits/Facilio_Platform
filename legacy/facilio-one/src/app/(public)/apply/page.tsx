import Link from "next/link";
import { Building2, MapPin, ArrowRight } from "lucide-react";
import { listPublicProperties } from "@/lib/onboarding/queries";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";
export const metadata = { title: "Find a space" };

export default async function ApplyPage() {
  const properties = await listPublicProperties();

  return (
    <div className="space-y-6">
      <div className="max-w-2xl">
        <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-green">Public onboarding</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-ink">Find your next space</h1>
        <p className="mt-2 text-muted">Browse live availability, get an instant itemised estimate, and apply — no account needed to start.</p>
      </div>

      {properties.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {properties.map((p) => (
            <Link key={p.id} href={`/apply/${p.id}`} className="group rounded-2xl border border-line bg-card p-5 shadow-card transition hover:border-green/40 hover:shadow-float">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-mint/60 text-green"><Building2 className="h-6 w-6" /></span>
                <div>
                  <h2 className="text-lg font-bold text-ink">{p.name}</h2>
                  <p className="text-xs text-muted">{p.type}</p>
                </div>
              </div>
              {p.tagline ? <p className="mt-3 text-sm text-muted">{p.tagline}</p> : null}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {p.industries.map((i) => <Badge key={i} tone="neutral">{i}</Badge>)}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-sm">
                <span className="flex items-center gap-1 text-muted">{p.city ? <><MapPin className="h-3.5 w-3.5" /> {p.city}</> : null}</span>
                <span className="flex items-center gap-1 font-semibold text-green">{p.publishedCount} spaces available <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState icon={Building2} title="No published availability yet" description="Check back soon — operators are publishing inventory." />
      )}
    </div>
  );
}
