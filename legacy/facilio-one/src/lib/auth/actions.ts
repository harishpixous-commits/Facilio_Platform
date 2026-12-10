"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  login,
  requestPasswordReset,
  resetPassword,
  acceptInvitation,
  verifyEmail,
} from "./service";
import { destroyCurrentSession, getActiveSession } from "./session";
import { passwordIssues } from "./password";

function meta() {
  const h = headers();
  return {
    ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local",
    userAgent: h.get("user-agent") || null,
  };
}

async function landingForUser(userId: string): Promise<string> {
  const memberships = await prisma.membership.findMany({
    where: { userId, status: "active" },
    include: { org: true },
  });
  if (memberships.some((m) => m.org.kind === "OPERATOR" || m.org.kind === "PLATFORM")) return "/app";
  if (memberships.some((m) => m.org.kind === "TENANT")) return "/portal";
  return "/login?e=no-access";
}

export type ActionState = { error?: string; ok?: boolean; message?: string };

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") || "");
  const password = String(formData.get("password") || "");
  if (!email || !password) return { error: "Enter your email and password." };

  const res = await login(email, password, meta());
  if (!res.ok) return { error: res.error };

  redirect(await landingForUser(res.userId));
}

export async function logoutAction() {
  await destroyCurrentSession();
  redirect("/login");
}

export async function requestResetAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") || "");
  const parsed = z.string().email().safeParse(email);
  if (!parsed.success) return { error: "Enter a valid email address." };
  await requestPasswordReset(email);
  return { ok: true, message: "If that email exists, a reset link has been sent. Check the Dev Mailbox in development." };
}

export async function resetPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const token = String(formData.get("token") || "");
  const password = String(formData.get("password") || "");
  const confirm = String(formData.get("confirm") || "");
  if (password !== confirm) return { error: "Passwords do not match." };
  const issues = passwordIssues(password);
  if (issues.length) return { error: issues.join(" ") };

  const res = await resetPassword(token, password);
  if (!res.ok) return { error: res.error };
  redirect(await landingForUser(res.userId));
}

export async function acceptInvitationAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const token = String(formData.get("token") || "");
  const name = String(formData.get("name") || "").trim();
  const password = String(formData.get("password") || "");
  const confirm = String(formData.get("confirm") || "");
  if (!name) return { error: "Enter your name." };
  if (password !== confirm) return { error: "Passwords do not match." };
  const issues = passwordIssues(password);
  if (issues.length) return { error: issues.join(" ") };

  const res = await acceptInvitation(token, { name, password }, meta());
  if (!res.ok) return { error: res.error };
  redirect(await landingForUser(res.userId));
}

export async function verifyEmailAction(token: string): Promise<ActionState> {
  const res = await verifyEmail(token);
  if (!res.ok) return { error: res.error };
  return { ok: true, message: "Your email has been verified." };
}

/** Used by settings to send a verification email to the current user. */
export async function sendMyVerificationAction(): Promise<ActionState> {
  const active = await getActiveSession();
  if (!active) return { error: "Not signed in." };
  const { sendEmailVerification } = await import("./service");
  await sendEmailVerification(active.user.id);
  return { ok: true, message: "Verification email sent. Check the Dev Mailbox." };
}
