"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOperator, getAuthContext } from "@/lib/auth/context";
import { assert } from "@/lib/rbac/permissions";
import { createInvitation } from "@/lib/auth/service";
import { revokeSession, revokeOtherSessions } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export type SettingsResult = { ok?: boolean; error?: string; message?: string };

export async function inviteUserAction(_prev: SettingsResult, formData: FormData): Promise<SettingsResult> {
  const op = await requireOperator();
  assert(op.resolver.can("user:invite"), "You cannot invite users.");

  const parsed = z
    .object({ email: z.string().email(), roleId: z.string().min(1) })
    .safeParse({ email: String(formData.get("email") || ""), roleId: String(formData.get("roleId") || "") });
  if (!parsed.success) return { error: "Enter a valid email and choose a role." };

  const role = await prisma.role.findUnique({ where: { id: parsed.data.roleId } });
  if (!role || (role.portal !== "OPERATOR" && role.portal !== "PLATFORM")) return { error: "Invalid role for the operator console." };

  await createInvitation({
    orgId: op.org.id,
    email: parsed.data.email,
    roleId: parsed.data.roleId,
    invitedByUserId: op.user.id,
    operatorOrgId: op.operatorOrgId,
  });
  revalidatePath("/app/settings/users");
  return { ok: true, message: "Invitation sent — the activation link is in the Dev Mailbox." };
}

export async function revokeInvitationAction(invitationId: string): Promise<SettingsResult> {
  const op = await requireOperator();
  assert(op.resolver.can("user:invite"), "Not allowed.");
  await prisma.invitation.updateMany({ where: { id: invitationId, orgId: op.org.id, status: "pending" }, data: { status: "revoked" } });
  revalidatePath("/app/settings/users");
  return { ok: true };
}

export async function revokeSessionAction(sessionId: string): Promise<SettingsResult> {
  const ctx = await getAuthContext();
  if (!ctx) return { error: "Not signed in." };
  await revokeSession(ctx.user.id, sessionId);
  revalidatePath("/app/settings/sessions");
  return { ok: true };
}

export async function revokeOtherSessionsAction(): Promise<SettingsResult> {
  const ctx = await getAuthContext();
  if (!ctx) return { error: "Not signed in." };
  await revokeOtherSessions(ctx.user.id, ctx.sessionId);
  revalidatePath("/app/settings/sessions");
  return { ok: true, message: "All other sessions signed out." };
}
