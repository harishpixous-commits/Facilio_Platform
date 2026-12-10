import * as React from "react";
import { cn } from "@/lib/utils";

type Tone = "neutral" | "green" | "orange" | "navy" | "amber" | "red" | "purple" | "slate";

const tones: Record<Tone, string> = {
  neutral: "bg-paper text-muted border-line",
  green: "bg-mint/70 text-green border-green/20",
  orange: "bg-orange/15 text-orange border-orange/30",
  navy: "bg-navy/10 text-navy border-navy/20",
  amber: "bg-[#fdf1d8] text-[#8a5a00] border-[#f0d8a0]",
  red: "bg-[#fbe6e3] text-status-blocked border-[#f3c6c0]",
  purple: "bg-[#efe9fb] text-status-reserved border-[#d9ccf5]",
  slate: "bg-slate-100 text-slate-600 border-slate-200",
};

export function Badge({
  tone = "neutral",
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
