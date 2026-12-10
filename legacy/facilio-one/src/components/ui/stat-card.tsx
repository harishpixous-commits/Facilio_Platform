import * as React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Dashboard stat card. Every card drills into the filtered records behind it
 * (per the brief) — so `href` is required.
 */
export function StatCard({
  label,
  value,
  sub,
  href,
  icon: Icon,
  tone = "green",
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  href: string;
  icon?: React.ComponentType<{ className?: string }>;
  tone?: "green" | "orange" | "navy" | "amber" | "red";
}) {
  const toneClasses: Record<string, string> = {
    green: "text-green bg-mint/60",
    orange: "text-orange bg-orange/15",
    navy: "text-navy bg-navy/10",
    amber: "text-[#8a5a00] bg-[#fdf1d8]",
    red: "text-status-blocked bg-[#fbe6e3]",
  };
  return (
    <Link
      href={href}
      className="group flex flex-col rounded-2xl border border-line bg-card p-4 shadow-card transition hover:border-green/40 hover:shadow-float focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</span>
        {Icon ? (
          <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg", toneClasses[tone])}>
            <Icon className="h-4 w-4" />
          </span>
        ) : null}
      </div>
      <div className="mt-3 text-2xl font-extrabold tracking-tight text-ink">{value}</div>
      <div className="mt-1 flex items-center gap-1 text-xs text-muted">
        {sub}
        <ArrowUpRight className="ml-auto h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
      </div>
    </Link>
  );
}
