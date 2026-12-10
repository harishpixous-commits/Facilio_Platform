import { prisma } from "@/lib/prisma";
import { toJsonOrNull } from "@/lib/json";

export type AuditInput = {
  orgId?: string | null;
  operatorOrgId?: string | null;
  actorUserId?: string | null;
  actorRole?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  before?: unknown;
  after?: unknown;
  reason?: string | null;
  ip?: string | null;
  source?: string;
};

/**
 * Append an immutable audit record. Every consequential mutation should call
 * this with actor, before/after snapshots and a reason where relevant.
 */
export async function audit(input: AuditInput): Promise<void> {
  await prisma.auditLog
    .create({
      data: {
        orgId: input.orgId ?? null,
        operatorOrgId: input.operatorOrgId ?? null,
        actorUserId: input.actorUserId ?? null,
        actorRole: input.actorRole ?? null,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId ?? null,
        before: toJsonOrNull(input.before),
        after: toJsonOrNull(input.after),
        reason: input.reason ?? null,
        ip: input.ip ?? null,
        source: input.source ?? "web",
      },
    })
    .catch((e) => {
      // Never let audit failures break the main flow, but surface in logs.
      console.error("[audit] failed to write", e);
    });
}
