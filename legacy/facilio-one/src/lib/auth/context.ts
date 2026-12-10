import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getActiveSession } from "./session";
import { buildPermMap, PermissionResolver } from "@/lib/rbac/permissions";
import type { Org, User } from "@prisma/client";

export type OrgContext = {
  membershipId: string;
  org: Org;
  /** operatorOrgId for scoping: the operator org itself, or a tenant's landlord. */
  operatorOrgId: string;
  resolver: PermissionResolver;
};

export type AuthContext = {
  user: User;
  isPlatform: boolean;
  sessionId: string;
  memberships: OrgContext[];
};

/** Load the full auth context for the current session, or null. */
export async function getAuthContext(): Promise<AuthContext | null> {
  const active = await getActiveSession();
  if (!active) return null;

  const user = await prisma.user.findUnique({
    where: { id: active.user.id },
    include: {
      memberships: {
        where: { status: "active" },
        include: {
          org: true,
          roles: {
            include: {
              role: {
                include: { permissions: { include: { permission: true } } },
              },
            },
          },
        },
      },
    },
  });
  if (!user) return null;

  const memberships: OrgContext[] = user.memberships.map((m) => {
    const permMap = buildPermMap(
      m.roles.map((mr) => ({
        scopeType: mr.scopeType,
        scopeId: mr.scopeId,
        role: {
          key: mr.role.key,
          permissions: mr.role.permissions.map((rp) => ({
            permission: { resource: rp.permission.resource, action: rp.permission.action },
          })),
        },
      })),
    );
    const roleKeys = m.roles.map((mr) => mr.role.key);
    return {
      membershipId: m.id,
      org: m.org,
      operatorOrgId: m.org.kind === "TENANT" ? m.org.operatorOrgId ?? m.org.id : m.org.id,
      resolver: new PermissionResolver(permMap, user.isPlatform, roleKeys),
    };
  });

  return { user, isPlatform: user.isPlatform, sessionId: active.session.id, memberships };
}

export async function requireUser(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  return ctx;
}

/** Operator-console context (OPERATOR org membership). */
export async function getOperatorContext(): Promise<(OrgContext & { user: User; isPlatform: boolean; sessionId: string }) | null> {
  const ctx = await getAuthContext();
  if (!ctx) return null;
  const op = ctx.memberships.find((m) => m.org.kind === "OPERATOR" || m.org.kind === "PLATFORM");
  if (!op) return null;
  return { ...op, user: ctx.user, isPlatform: ctx.isPlatform, sessionId: ctx.sessionId };
}

export async function requireOperator() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  const op = ctx.memberships.find((m) => m.org.kind === "OPERATOR" || m.org.kind === "PLATFORM");
  if (!op) redirect("/login?e=no-operator-access");
  return { ...op, user: ctx.user, isPlatform: ctx.isPlatform, sessionId: ctx.sessionId };
}

/** Tenant-portal context (TENANT org membership). */
export async function getTenantContext(): Promise<(OrgContext & { user: User; isPlatform: boolean; sessionId: string }) | null> {
  const ctx = await getAuthContext();
  if (!ctx) return null;
  const t = ctx.memberships.find((m) => m.org.kind === "TENANT");
  if (!t) return null;
  return { ...t, user: ctx.user, isPlatform: ctx.isPlatform, sessionId: ctx.sessionId };
}

export async function requireTenant() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  const t = ctx.memberships.find((m) => m.org.kind === "TENANT");
  if (!t) redirect("/login?e=no-tenant-access");
  return { ...t, user: ctx.user, isPlatform: ctx.isPlatform, sessionId: ctx.sessionId };
}

/** After login, decide where to send the user based on their memberships. */
export function landingPathFor(memberships: OrgContext[]): string {
  if (memberships.some((m) => m.org.kind === "OPERATOR" || m.org.kind === "PLATFORM")) return "/app";
  if (memberships.some((m) => m.org.kind === "TENANT")) return "/portal";
  return "/login?e=no-access";
}
