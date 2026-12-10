import { prisma } from "@/lib/prisma";
import { parseJsonOrNull } from "@/lib/json";
import { RULE_DEFAULTS, type ResolvedRules } from "./defaults";

/**
 * Resolves platform-level rule defaults (security timers, commercial defaults)
 * from GLOBAL RuleDefault rows, falling back to RULE_DEFAULTS. Cached briefly to
 * avoid a DB round-trip on every request.
 */
let cache: { at: number; rules: ResolvedRules } | null = null;
const CACHE_MS = 30_000;

export async function getPlatformRules(): Promise<ResolvedRules> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.rules;

  const rules: ResolvedRules = { ...RULE_DEFAULTS };
  try {
    const profile = await prisma.configProfile.findFirst({
      where: { level: "GLOBAL", status: "published" },
      orderBy: { version: "desc" },
      include: { rules: true },
    });
    if (profile) {
      for (const r of profile.rules) {
        const val = parseJsonOrNull<unknown>(r.value);
        if (val != null && r.key in rules) {
          // @ts-expect-error dynamic assignment against known keys
          rules[r.key] = val;
        }
      }
    }
  } catch {
    // DB not ready yet (e.g. during first migration) — use defaults.
  }

  cache = { at: Date.now(), rules };
  return rules;
}

export function invalidatePlatformRulesCache() {
  cache = null;
}
