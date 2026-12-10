import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getPlatformRules } from "@/lib/config/settings";
import { generateToken, hashToken } from "./tokens";
import type { Session, User } from "@prisma/client";

export const SESSION_COOKIE = "fac_session";

type SessionMeta = { ip?: string | null; userAgent?: string | null; device?: string | null };

function cookieOptions(expires: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  };
}

/** Create a DB-backed session and set the session cookie. */
export async function createSession(userId: string, meta: SessionMeta = {}): Promise<Session> {
  const rules = await getPlatformRules();
  const raw = generateToken();
  const expiresAt = new Date(Date.now() + rules.sessionDurationDays * 24 * 60 * 60 * 1000);

  const session = await prisma.session.create({
    data: {
      userId,
      tokenHash: hashToken(raw),
      ip: meta.ip ?? null,
      userAgent: meta.userAgent ?? null,
      device: meta.device ?? deviceFromUserAgent(meta.userAgent),
      expiresAt,
    },
  });

  cookies().set(SESSION_COOKIE, raw, cookieOptions(expiresAt));
  return session;
}

export type ActiveSession = { session: Session; user: User };

/**
 * Validate the current session cookie. Enforces revocation, absolute expiry and
 * idle timeout. Returns null when there is no valid session.
 */
export async function getActiveSession(): Promise<ActiveSession | null> {
  const raw = cookies().get(SESSION_COOKIE)?.value;
  if (!raw) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(raw) },
    include: { user: true },
  });
  if (!session) return null;

  const now = Date.now();
  if (session.revokedAt) return null;
  if (session.expiresAt.getTime() < now) return null;

  const rules = await getPlatformRules();
  const idleMs = rules.idleTimeoutMinutes * 60 * 1000;
  if (now - session.lastSeenAt.getTime() > idleMs) {
    // Idle too long — revoke so it cannot be reused.
    await prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } }).catch(() => {});
    return null;
  }
  if (session.user.status === "disabled") return null;

  // Throttled last-seen refresh (avoid a write on every render).
  if (now - session.lastSeenAt.getTime() > 60_000) {
    await prisma.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } }).catch(() => {});
  }

  return { session, user: session.user };
}

/** Revoke the current session and clear the cookie. */
export async function destroyCurrentSession() {
  const raw = cookies().get(SESSION_COOKIE)?.value;
  if (raw) {
    await prisma.session
      .updateMany({ where: { tokenHash: hashToken(raw) }, data: { revokedAt: new Date() } })
      .catch(() => {});
  }
  cookies().delete(SESSION_COOKIE);
}

export async function listUserSessions(userId: string) {
  return prisma.session.findMany({
    where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { lastSeenAt: "desc" },
  });
}

export async function revokeSession(userId: string, sessionId: string) {
  await prisma.session.updateMany({
    where: { id: sessionId, userId },
    data: { revokedAt: new Date() },
  });
}

export async function revokeOtherSessions(userId: string, keepSessionId: string) {
  await prisma.session.updateMany({
    where: { userId, id: { not: keepSessionId }, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function currentSessionId(): Promise<string | null> {
  const raw = cookies().get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const s = await prisma.session.findUnique({ where: { tokenHash: hashToken(raw) }, select: { id: true } });
  return s?.id ?? null;
}

function deviceFromUserAgent(ua?: string | null): string {
  if (!ua) return "Unknown device";
  if (/mobile/i.test(ua)) return "Mobile";
  if (/tablet|ipad/i.test(ua)) return "Tablet";
  if (/windows/i.test(ua)) return "Windows";
  if (/mac os/i.test(ua)) return "macOS";
  if (/linux/i.test(ua)) return "Linux";
  return "Desktop";
}
