import Link from "next/link";
import { Users, ShieldCheck, MonitorSmartphone, ScrollText, Puzzle, Palette, KeyRound, Boxes } from "lucide-react";
import { requireOperator } from "@/lib/auth/context";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Settings" };

const TILES = [
  { href: "/app/settings/users", icon: Users, title: "Users & invites", desc: "Invite staff, assign scoped roles, manage pending invitations.", perm: "user:read" },
  { href: "/app/settings/roles", icon: ShieldCheck, title: "Roles & permissions", desc: "System and custom roles with their resource/action grants.", perm: "role:read" },
  { href: "/app/settings/sessions", icon: MonitorSmartphone, title: "Sessions & devices", desc: "See active sessions and revoke them individually or all at once." },
  { href: "/app/settings/audit", icon: ScrollText, title: "Audit log", desc: "Every consequential action — actor, change, reason, time.", perm: "audit:read" },
  { href: "/app/settings/config", icon: Puzzle, title: "Configuration", desc: "Layered config, rule defaults, property types & industries.", perm: "config:read" },
  { href: "/app/properties", icon: Palette, title: "Branding & modules", desc: "Per-property branding, terminology and enabled modules.", perm: "property:read" },
];

export default async function SettingsPage() {
  const op = await requireOperator();
  const tiles = TILES.filter((t) => !t.perm || op.resolver.hasAny(t.perm) || op.isPlatform);

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Organisation, access, configuration and platform administration." />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((t) => (
          <Link key={t.href} href={t.href} className="group rounded-2xl border border-line bg-card p-5 shadow-card transition hover:border-green/40 hover:shadow-float">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-mint/60 text-green">
              <t.icon className="h-5 w-5" />
            </span>
            <h3 className="mt-3 text-base font-bold text-ink">{t.title}</h3>
            <p className="mt-1 text-sm text-muted">{t.desc}</p>
          </Link>
        ))}
        <div className="rounded-2xl border border-dashed border-line bg-paper/40 p-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-paper text-muted">
            <KeyRound className="h-5 w-5" />
          </span>
          <h3 className="mt-3 flex items-center gap-2 text-base font-bold text-ink">
            Payment keys <Badge tone="neutral">Phase 2</Badge>
          </h3>
          <p className="mt-1 text-sm text-muted">Razorpay / PayU credentials, webhook secrets — configured when billing ships.</p>
        </div>
      </div>
    </div>
  );
}
