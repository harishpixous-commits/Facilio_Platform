import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge Tailwind class names, de-duplicating conflicts. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format a date in a property's timezone (falls back to local). */
export function formatDate(
  d: Date | string | null | undefined,
  opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short", year: "numeric" },
  locale = "en-IN",
): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale, opts).format(date);
}

export function formatDateTime(d: Date | string | null | undefined, locale = "en-IN"): string {
  return formatDate(
    d,
    { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" },
    locale,
  );
}

/** Relative-time label ("2h ago"). */
export function timeAgo(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  const table: [number, string][] = [
    [60, "s"],
    [3600, "m"],
    [86400, "h"],
    [604800, "d"],
    [2592000, "w"],
  ];
  if (seconds < 60) return "just now";
  for (let i = table.length - 1; i >= 0; i--) {
    const [limit, unit] = table[i];
    if (seconds >= limit) return `${Math.floor(seconds / limit)}${unit} ago`;
  }
  return "just now";
}

export function formatArea(sqft: number | null | undefined): string {
  if (sqft == null) return "—";
  return `${new Intl.NumberFormat("en-IN").format(Math.round(sqft))} sq ft`;
}

export function formatNumber(n: number | null | undefined): string {
  if (n == null) return "—";
  return new Intl.NumberFormat("en-IN").format(n);
}

/** Generate a short human reference like APP-7F3K2. */
export function shortRef(prefix: string, seed: string): string {
  const base = seed.replace(/[^a-z0-9]/gi, "").toUpperCase();
  return `${prefix}-${base.slice(-6)}`;
}

export function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}
