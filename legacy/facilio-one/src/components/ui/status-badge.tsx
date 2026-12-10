import * as React from "react";
import {
  Archive,
  Ban,
  Bookmark,
  CheckCircle2,
  Clock,
  Lock,
  Pencil,
  PieChart,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { VISUAL_STATUS_META, type VisualStatus } from "@/lib/enums";
import { cn } from "@/lib/utils";

const ICONS: Record<VisualStatus, LucideIcon> = {
  available: CheckCircle2,
  partially_allocated: PieChart,
  fully_allocated: Lock,
  held: Clock,
  reserved: Bookmark,
  blocked: Ban,
  under_maintenance: Wrench,
  decommissioned: Archive,
  draft: Pencil,
};

/**
 * Status is never conveyed by colour alone: every badge carries a colour, an
 * icon and a text label (WCAG 2.2 AA).
 */
export function StatusBadge({
  status,
  className,
  size = "md",
}: {
  status: VisualStatus;
  className?: string;
  size?: "sm" | "md";
}) {
  const meta = VISUAL_STATUS_META[status];
  const Icon = ICONS[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-semibold",
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-0.5 text-xs",
        className,
      )}
      style={{ color: meta.color, borderColor: `${meta.color}33`, backgroundColor: `${meta.color}14` }}
    >
      <Icon className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"} aria-hidden />
      {meta.label}
    </span>
  );
}

/** Small colour swatch + icon for dense grids; keeps an accessible name. */
export function StatusDot({ status }: { status: VisualStatus }) {
  const meta = VISUAL_STATUS_META[status];
  const Icon = ICONS[status];
  return (
    <span
      className="inline-flex h-4 w-4 items-center justify-center rounded"
      style={{ backgroundColor: `${meta.color}22`, color: meta.color }}
      role="img"
      aria-label={meta.label}
      title={meta.label}
    >
      <Icon className="h-2.5 w-2.5" aria-hidden />
    </span>
  );
}

export function StatusLegend({ statuses }: { statuses: VisualStatus[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5">
      {statuses.map((s) => {
        const meta = VISUAL_STATUS_META[s];
        const Icon = ICONS[s];
        return (
          <span key={s} className="inline-flex items-center gap-1.5 text-xs text-muted">
            <span
              className="inline-flex h-4 w-4 items-center justify-center rounded"
              style={{ backgroundColor: `${meta.color}22`, color: meta.color }}
            >
              <Icon className="h-2.5 w-2.5" aria-hidden />
            </span>
            {meta.label}
          </span>
        );
      })}
    </div>
  );
}
