import { Lock, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

/**
 * Clearly-labeled future-state screen. Phase 2 modules are rendered as
 * high-fidelity previews; Phase 3+ as lightweight labeled placeholders. No
 * deceptive controls — nothing here pretends to be wired.
 */
export function FutureModule({
  title,
  phase,
  description,
  features,
  eta,
}: {
  title: string;
  phase: 2 | 3 | 4;
  description: string;
  features: string[];
  eta?: string;
}) {
  const label = phase === 2 ? "Phase 2 · first usable release" : phase === 3 ? "Phase 3" : "Phase 4";
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        actions={
          <Badge tone={phase === 2 ? "orange" : "neutral"}>
            <Sparkles className="h-3 w-3" /> {label}
          </Badge>
        }
      />

      <Card>
        <CardContent className="flex flex-col items-center gap-4 p-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-mint/60 text-green">
            <Lock className="h-7 w-7" />
          </div>
          <div className="max-w-md">
            <h2 className="text-lg font-bold text-ink">Designed, not yet wired</h2>
            <p className="mt-1 text-sm text-muted">
              This module is part of the roadmap. The information architecture and flows are designed; functionality
              ships in {label}. {eta ?? ""}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5">
          <p className="mb-3 text-xs font-bold uppercase tracking-wide text-muted">What this module will do</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {features.map((f) => (
              <li key={f} className="flex items-start gap-2 rounded-xl border border-line bg-paper/50 p-3 text-sm text-ink">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-orange" />
                {f}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
