import type { ScopeType } from "@/lib/enums";

/**
 * Runtime permission resolution. A membership's roles are flattened into a map
 * of `resource:action` -> set of scope keys. A scope key is either "ORG"
 * (applies org-wide) or "<TYPE>:<id>" (applies to that property/building/etc).
 */

export type ScopeKey = string; // "ORG" | "PROPERTY:<id>" | "BUILDING:<id>" ...

export type MembershipRoleInput = {
  scopeType: string;
  scopeId: string | null;
  role: { key: string; permissions: { permission: { resource: string; action: string } }[] };
};

export type PermMap = Map<string, Set<ScopeKey>>;

export function buildPermMap(membershipRoles: MembershipRoleInput[]): PermMap {
  const map: PermMap = new Map();
  for (const mr of membershipRoles) {
    const scopeKey: ScopeKey =
      mr.scopeType === "ORG" ? "ORG" : `${mr.scopeType}:${mr.scopeId ?? ""}`;
    for (const rp of mr.role.permissions) {
      const key = `${rp.permission.resource}:${rp.permission.action}`;
      if (!map.has(key)) map.set(key, new Set());
      map.get(key)!.add(scopeKey);
    }
  }
  return map;
}

export type PropertyScope = "ALL" | string[];

export class PermissionResolver {
  constructor(
    private readonly map: PermMap,
    private readonly isPlatform: boolean,
    public readonly roleKeys: string[],
  ) {}

  /** True if the permission is granted org-wide (or the user is platform admin). */
  can(perm: string): boolean {
    if (this.isPlatform) return true;
    const scopes = this.map.get(perm);
    return !!scopes && scopes.has("ORG");
  }

  /** Any grant at all for this permission, regardless of scope. */
  hasAny(perm: string): boolean {
    if (this.isPlatform) return true;
    const scopes = this.map.get(perm);
    return !!scopes && scopes.size > 0;
  }

  /** Which properties this permission applies to. "ALL" = unrestricted. */
  propertyScope(perm: string): PropertyScope {
    if (this.isPlatform) return "ALL";
    const scopes = this.map.get(perm);
    if (!scopes || scopes.size === 0) return [];
    if (scopes.has("ORG")) return "ALL";
    const ids: string[] = [];
    for (const s of scopes) {
      const [type, id] = s.split(":");
      if (type === "PROPERTY" && id) ids.push(id);
    }
    return ids;
  }

  canForProperty(perm: string, propertyId: string): boolean {
    const scope = this.propertyScope(perm);
    return scope === "ALL" || scope.includes(propertyId);
  }

  /** Build a Prisma `where` fragment that restricts by accessible properties. */
  propertyWhere(perm: string): { propertyId?: { in: string[] } } | Record<string, never> {
    const scope = this.propertyScope(perm);
    if (scope === "ALL") return {};
    return { propertyId: { in: scope.length ? scope : ["__none__"] } };
  }
}

export class ForbiddenError extends Error {
  constructor(message = "You do not have permission to perform this action.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export function assert(condition: unknown, message?: string): asserts condition {
  if (!condition) throw new ForbiddenError(message);
}

export const SCOPE_LABELS: Record<ScopeType, string> = {
  ORG: "Organisation-wide",
  PROPERTY: "Property",
  BUILDING: "Building",
  FLOOR: "Floor",
  ZONE: "Zone",
};
