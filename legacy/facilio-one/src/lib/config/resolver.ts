import { prisma } from "@/lib/prisma";
import { parseJson } from "@/lib/json";
import { RULE_DEFAULTS } from "./defaults";

/**
 * Configuration resolver. Deep-merges configuration across the inheritance
 * chain — Global -> Property Type -> ordered Industry Profiles -> Property
 * override — so behaviour (modules, terminology, required documents, custom
 * fields, rules) is data-driven per property. A single code path serves every
 * property type and industry.
 *
 * Precedence: later layers override earlier ones. Among multiple industries the
 * primary first, then higher priority, wins — and conflicting rule values across
 * industries are recorded so operators can see them.
 */

export type ModuleConfig = { enabled: boolean; config: Record<string, unknown> };
export type ComplianceDoc = {
  docType: string;
  label: string;
  required: boolean;
  appliesTo: string;
  expiryTracked: boolean;
  description?: string | null;
  order: number;
};
export type CustomField = {
  entityType: string;
  key: string;
  label: string;
  dataType: string;
  required: boolean;
  options: unknown;
  order: number;
};
export type RuleConflict = { key: string; values: { source: string; value: unknown }[] };

export type ResolvedConfig = {
  propertyId: string;
  modules: Record<string, ModuleConfig>;
  terminology: Record<string, string>;
  complianceDocs: ComplianceDoc[];
  customFields: CustomField[];
  rules: Record<string, unknown>;
  conflicts: RuleConflict[];
  industries: { id: string; priority: number; isPrimary: boolean; name: string }[];
};

const cache = new Map<string, { at: number; value: ResolvedConfig }>();
const CACHE_MS = 20_000;

type ProfileWithChildren = Awaited<ReturnType<typeof loadProfile>>;

async function loadProfile(level: string, refId: string | null) {
  return prisma.configProfile.findFirst({
    where: { level, refId, status: "published" },
    orderBy: { version: "desc" },
    include: {
      moduleToggles: true,
      terminology: true,
      complianceDocs: true,
      customFields: true,
      rules: true,
    },
  });
}

export async function resolveConfigForProperty(propertyId: string): Promise<ResolvedConfig> {
  const cached = cache.get(propertyId);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;

  const property = await prisma.property.findUnique({
    where: { id: propertyId },
    include: { industries: { include: { industryProfile: true } } },
  });
  if (!property) throw new Error(`Property ${propertyId} not found`);

  // Apply-order for industries: least important first so the most important
  // (primary, then highest priority) is applied last and wins.
  const industries = [...property.industries].sort((a, b) => {
    if (a.isPrimary !== b.isPrimary) return a.isPrimary ? 1 : -1; // primary last
    return a.priority - b.priority; // higher priority last
  });

  const layers: { source: string; profile: ProfileWithChildren }[] = [];
  layers.push({ source: "GLOBAL", profile: await loadProfile("GLOBAL", null) });
  layers.push({ source: "PROPERTY_TYPE", profile: await loadProfile("PROPERTY_TYPE", property.propertyTypeId) });
  for (const ind of industries) {
    layers.push({
      source: `INDUSTRY:${ind.industryProfile.name}`,
      profile: await loadProfile("INDUSTRY", ind.industryProfileId),
    });
  }
  layers.push({ source: "PROPERTY", profile: await loadProfile("PROPERTY", propertyId) });

  const modules: Record<string, ModuleConfig> = {};
  const terminology: Record<string, string> = {};
  const complianceMap = new Map<string, ComplianceDoc>();
  const customFieldMap = new Map<string, CustomField>();
  const rules: Record<string, unknown> = { ...RULE_DEFAULTS };

  // Track rule provenance among INDUSTRY layers to detect conflicts.
  const industryRuleValues = new Map<string, { source: string; value: unknown }[]>();

  for (const { source, profile } of layers) {
    if (!profile) continue;

    for (const m of profile.moduleToggles) {
      modules[m.moduleKey] = {
        enabled: m.enabled,
        config: { ...(modules[m.moduleKey]?.config ?? {}), ...parseJson<Record<string, unknown>>(m.config, {}) },
      };
    }
    for (const t of profile.terminology) terminology[t.key] = t.value;
    for (const d of profile.complianceDocs) {
      complianceMap.set(d.docType, {
        docType: d.docType,
        label: d.label,
        required: d.required,
        appliesTo: d.appliesTo,
        expiryTracked: d.expiryTracked,
        description: d.description,
        order: d.order,
      });
    }
    for (const f of profile.customFields) {
      customFieldMap.set(`${f.entityType}:${f.key}`, {
        entityType: f.entityType,
        key: f.key,
        label: f.label,
        dataType: f.dataType,
        required: f.required,
        options: parseJson<unknown>(f.options, null),
        order: f.order,
      });
    }
    for (const r of profile.rules) {
      const value = parseJson<unknown>(r.value, null);
      rules[r.key] = value;
      if (source.startsWith("INDUSTRY:")) {
        const arr = industryRuleValues.get(r.key) ?? [];
        arr.push({ source, value });
        industryRuleValues.set(r.key, arr);
      }
    }
  }

  const conflicts: RuleConflict[] = [];
  for (const [key, vals] of industryRuleValues) {
    const distinct = new Map(vals.map((v) => [JSON.stringify(v.value), v]));
    if (distinct.size > 1) conflicts.push({ key, values: vals });
  }

  const value: ResolvedConfig = {
    propertyId,
    modules,
    terminology,
    complianceDocs: [...complianceMap.values()].sort((a, b) => a.order - b.order),
    customFields: [...customFieldMap.values()].sort((a, b) => a.order - b.order),
    rules,
    conflicts,
    industries: industries.map((i) => ({
      id: i.industryProfileId,
      priority: i.priority,
      isPrimary: i.isPrimary,
      name: i.industryProfile.name,
    })),
  };

  cache.set(propertyId, { at: Date.now(), value });
  return value;
}

export function invalidateConfigCache(propertyId?: string) {
  if (propertyId) cache.delete(propertyId);
  else cache.clear();
}

// ---- Accessors -----------------------------------------------------------

export function isModuleEnabled(cfg: ResolvedConfig, moduleKey: string): boolean {
  return cfg.modules[moduleKey]?.enabled ?? false;
}

export function getTerm(cfg: ResolvedConfig, key: string, fallback: string): string {
  return cfg.terminology[key] ?? fallback;
}

export function getRule<T>(cfg: ResolvedConfig, key: string, fallback: T): T {
  const v = cfg.rules[key];
  return (v == null ? fallback : (v as T));
}

export function requiredDocsFor(cfg: ResolvedConfig, appliesTo = "tenant"): ComplianceDoc[] {
  return cfg.complianceDocs.filter((d) => d.appliesTo === appliesTo);
}
