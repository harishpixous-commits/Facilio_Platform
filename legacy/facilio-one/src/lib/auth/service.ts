import { prisma } from "@/lib/prisma";
import { getPlatformRules } from "@/lib/config/settings";
import { hashPassword, verifyPassword } from "./password";
import { generateToken, hashToken } from "./tokens";
import { createSession } from "./session";
import {
  sendVerificationEmail,
  sendInvitationEmail,
  sendPasswordResetEmail,
} from "@/lib/email";
import { audit } from "@/lib/audit";

type Meta = { ip?: string | null; userAgent?: string | null };

export type AuthResult =
  | { ok: true; userId: string }
  | { ok: false; error: string; retryAfterMinutes?: number };

// ---- Login rate limiting -------------------------------------------------

export async function loginBlock(email: string): Promise<{ blocked: boolean; retryAfterMinutes: number }> {
  const rules = await getPlatformRules();
  const windowStart = new Date(Date.now() - rules.loginWindowMinutes * 60 * 1000);
  const attempts = await prisma.loginAttempt.findMany({
    where: { email: email.toLowerCase(), success: false, createdAt: { gt: windowStart } },
    orderBy: { createdAt: "desc" },
  });
  if (attempts.length >= rules.loginMaxAttempts) {
    const last = attempts[0].createdAt.getTime();
    const unlockAt = last + rules.loginLockoutMinutes * 60 * 1000;
    if (unlockAt > Date.now()) {
      return { blocked: true, retryAfterMinutes: Math.ceil((unlockAt - Date.now()) / 60000) };
    }
  }
  return { blocked: false, retryAfterMinutes: 0 };
}

export async function login(email: string, password: string, meta: Meta = {}): Promise<AuthResult> {
  const normalized = email.trim().toLowerCase();

  const block = await loginBlock(normalized);
  if (block.blocked) {
    return { ok: false, error: `Too many attempts. Try again in ${block.retryAfterMinutes} minute(s).`, retryAfterMinutes: block.retryAfterMinutes };
  }

  const user = await prisma.user.findUnique({ where: { email: normalized } });
  const record = (success: boolean) =>
    prisma.loginAttempt.create({ data: { email: normalized, ip: meta.ip ?? null, success } });

  if (!user || !user.passwordHash) {
    await record(false);
    return { ok: false, error: "Invalid email or password." };
  }
  if (user.status === "disabled") {
    await record(false);
    return { ok: false, error: "This account is disabled." };
  }

  const valid = await verifyPassword(password, user.passwordHash);
  await record(valid);
  if (!valid) return { ok: false, error: "Invalid email or password." };

  await createSession(user.id, meta);
  await audit({ actorUserId: user.id, action: "auth.login", resourceType: "user", resourceId: user.id, ip: meta.ip });
  return { ok: true, userId: user.id };
}

// ---- Password reset ------------------------------------------------------

export async function requestPasswordReset(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: normalized } });
  // Always behave the same to avoid leaking whether an account exists.
  if (!user) return;

  const rules = await getPlatformRules();
  const raw = generateToken();
  await prisma.passwordReset.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(raw),
      expiresAt: new Date(Date.now() + rules.passwordResetExpiryHours * 60 * 60 * 1000),
    },
  });
  await sendPasswordResetEmail({ to: user.email, name: user.name, token: raw });
}

export async function resetPassword(token: string, newPassword: string): Promise<AuthResult> {
  const pr = await prisma.passwordReset.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
  if (!pr || pr.consumedAt || pr.expiresAt.getTime() < Date.now()) {
    return { ok: false, error: "This reset link is invalid or has expired." };
  }
  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction([
    prisma.user.update({ where: { id: pr.userId }, data: { passwordHash } }),
    prisma.passwordReset.update({ where: { id: pr.id }, data: { consumedAt: new Date() } }),
    // Revoke all existing sessions on password change.
    prisma.session.updateMany({ where: { userId: pr.userId, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  await audit({ actorUserId: pr.userId, action: "auth.password_reset", resourceType: "user", resourceId: pr.userId });
  return { ok: true, userId: pr.userId };
}

// ---- Email verification --------------------------------------------------

export async function sendEmailVerification(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  const rules = await getPlatformRules();
  const raw = generateToken();
  await prisma.emailVerification.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(raw),
      expiresAt: new Date(Date.now() + rules.emailVerificationExpiryHours * 60 * 60 * 1000),
    },
  });
  await sendVerificationEmail({ to: user.email, name: user.name, token: raw });
}

export async function verifyEmail(token: string): Promise<AuthResult> {
  const ev = await prisma.emailVerification.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!ev || ev.consumedAt || ev.expiresAt.getTime() < Date.now()) {
    return { ok: false, error: "This verification link is invalid or has expired." };
  }
  await prisma.$transaction([
    prisma.user.update({ where: { id: ev.userId }, data: { emailVerified: true } }),
    prisma.emailVerification.update({ where: { id: ev.id }, data: { consumedAt: new Date() } }),
  ]);
  return { ok: true, userId: ev.userId };
}

// ---- Invitations ---------------------------------------------------------

export async function createInvitation(opts: {
  orgId: string;
  email: string;
  roleId: string;
  scopeType?: string;
  scopeId?: string | null;
  invitedByUserId: string;
  operatorOrgId?: string | null;
}): Promise<{ id: string; token: string }> {
  const rules = await getPlatformRules();
  const raw = generateToken();
  const [org, role, inviter] = await Promise.all([
    prisma.org.findUnique({ where: { id: opts.orgId } }),
    prisma.role.findUnique({ where: { id: opts.roleId } }),
    prisma.user.findUnique({ where: { id: opts.invitedByUserId } }),
  ]);
  const invitation = await prisma.invitation.create({
    data: {
      orgId: opts.orgId,
      email: opts.email.trim().toLowerCase(),
      roleId: opts.roleId,
      scopeType: opts.scopeType ?? "ORG",
      scopeId: opts.scopeId ?? null,
      tokenHash: hashToken(raw),
      invitedByUserId: opts.invitedByUserId,
      expiresAt: new Date(Date.now() + rules.invitationExpiryDays * 24 * 60 * 60 * 1000),
    },
  });
  await sendInvitationEmail({
    to: opts.email,
    orgName: org?.name ?? "your organisation",
    roleName: role?.name ?? "member",
    inviterName: inviter?.name ?? "An administrator",
    token: raw,
  });
  await audit({
    orgId: opts.orgId,
    operatorOrgId: opts.operatorOrgId ?? null,
    actorUserId: opts.invitedByUserId,
    action: "user.invite",
    resourceType: "invitation",
    resourceId: invitation.id,
    after: { email: opts.email, roleId: opts.roleId },
  });
  return { id: invitation.id, token: raw };
}

export async function getInvitationByToken(token: string) {
  const inv = await prisma.invitation.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { org: true, role: true },
  });
  if (!inv || inv.status !== "pending" || inv.expiresAt.getTime() < Date.now()) return null;
  return inv;
}

export async function acceptInvitation(
  token: string,
  input: { name: string; password: string },
  meta: Meta = {},
): Promise<AuthResult> {
  const inv = await getInvitationByToken(token);
  if (!inv) return { ok: false, error: "This invitation is invalid or has expired." };

  const email = inv.email.toLowerCase();
  const passwordHash = await hashPassword(input.password);

  const userId = await prisma.$transaction(async (tx) => {
    let user = await tx.user.findUnique({ where: { email } });
    if (!user) {
      user = await tx.user.create({
        data: { email, name: input.name, passwordHash, status: "active", emailVerified: true },
      });
    } else {
      user = await tx.user.update({
        where: { id: user.id },
        data: { passwordHash, status: "active", emailVerified: true, name: user.name || input.name },
      });
    }

    const membership = await tx.membership.upsert({
      where: { userId_orgId: { userId: user.id, orgId: inv.orgId } },
      create: { userId: user.id, orgId: inv.orgId, status: "active" },
      update: { status: "active" },
    });
    await tx.membershipRole.create({
      data: {
        membershipId: membership.id,
        roleId: inv.roleId,
        scopeType: inv.scopeType,
        scopeId: inv.scopeId,
      },
    });
    await tx.invitation.update({ where: { id: inv.id }, data: { status: "accepted", acceptedAt: new Date() } });
    return user.id;
  });

  await createSession(userId, meta);
  await audit({ orgId: inv.orgId, actorUserId: userId, action: "user.invite_accepted", resourceType: "invitation", resourceId: inv.id });
  return { ok: true, userId };
}
