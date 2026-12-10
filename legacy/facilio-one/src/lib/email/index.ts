import { randomUUID } from "node:crypto";
import { saveDevMail, type DevMail } from "./dev-store";

export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
  category?: string;
  actionUrl?: string;
};

export interface EmailService {
  send(msg: EmailMessage): Promise<{ id: string }>;
}

/** Dev/preview adapter: writes to the Dev Mailbox and logs the action link. */
class LocalEmailAdapter implements EmailService {
  async send(msg: EmailMessage): Promise<{ id: string }> {
    const id = randomUUID();
    const mail: DevMail = {
      id,
      to: msg.to,
      subject: msg.subject,
      category: msg.category ?? "general",
      html: msg.html,
      text: msg.text,
      actionUrl: msg.actionUrl,
      createdAt: new Date().toISOString(),
    };
    await saveDevMail(mail);
    if (msg.actionUrl) {
      // Surface the actionable link in server logs for convenience.
      console.log(`[email:local] ${msg.category ?? "general"} -> ${msg.to}\n  ${msg.actionUrl}`);
    }
    return { id };
  }
}

/**
 * Production readiness gate. The app must not run in production with the local
 * (Dev Mailbox) provider — a real provider is required before launch.
 */
export function assertEmailReadyForProduction() {
  if (process.env.NODE_ENV === "production" && (process.env.EMAIL_PROVIDER ?? "local") === "local") {
    throw new Error(
      "EMAIL_PROVIDER is 'local' in production. Configure a real email provider before launch (see docs/deployment-guide.md).",
    );
  }
}

export function getEmailService(): EmailService {
  const provider = process.env.EMAIL_PROVIDER ?? "local";
  if (provider === "local") {
    assertEmailReadyForProduction();
    return new LocalEmailAdapter();
  }
  // Real providers (SES/SendGrid/etc.) are wired in a later phase behind this
  // same interface. Until then, fail loudly rather than silently dropping mail.
  throw new Error(`Email provider '${provider}' is not configured yet.`);
}

// ---- Link builders -------------------------------------------------------

function appUrl(): string {
  return (process.env.APP_URL || "http://localhost:3100").replace(/\/$/, "");
}

export const links = {
  invite: (token: string) => `${appUrl()}/invite/${token}`,
  verifyEmail: (token: string) => `${appUrl()}/verify-email?token=${token}`,
  resetPassword: (token: string) => `${appUrl()}/reset-password?token=${token}`,
};

// ---- Templated senders ---------------------------------------------------

function shell(title: string, body: string, button?: { label: string; url: string }): string {
  return `<div style="font-family:Inter,Segoe UI,sans-serif;background:#f7f8f3;padding:24px">
  <div style="max-width:520px;margin:auto;background:#fff;border:1px solid #dfe6dc;border-radius:16px;padding:28px">
    <div style="color:#1d6b4f;font-weight:800;letter-spacing:.14em;font-size:12px">FACILIO ONE</div>
    <h1 style="font-size:20px;color:#17221e;margin:12px 0">${title}</h1>
    <div style="color:#65716c;font-size:14px;line-height:1.6">${body}</div>
    ${
      button
        ? `<a href="${button.url}" style="display:inline-block;margin-top:18px;background:#1d6b4f;color:#fff;text-decoration:none;padding:11px 18px;border-radius:999px;font-weight:600">${button.label}</a>
    <p style="color:#94a3b8;font-size:12px;margin-top:14px;word-break:break-all">${button.url}</p>`
        : ""
    }
  </div></div>`;
}

export async function sendInvitationEmail(opts: {
  to: string;
  orgName: string;
  roleName: string;
  inviterName: string;
  token: string;
}) {
  const url = links.invite(opts.token);
  return getEmailService().send({
    to: opts.to,
    category: "invitation",
    subject: `You're invited to ${opts.orgName} on Facilio One`,
    actionUrl: url,
    text: `${opts.inviterName} invited you to join ${opts.orgName} as ${opts.roleName}. Accept: ${url}`,
    html: shell(
      "You've been invited",
      `<strong>${opts.inviterName}</strong> invited you to join <strong>${opts.orgName}</strong> as <strong>${opts.roleName}</strong>. Set your password to activate your account.`,
      { label: "Accept invitation", url },
    ),
  });
}

export async function sendVerificationEmail(opts: { to: string; name: string; token: string }) {
  const url = links.verifyEmail(opts.token);
  return getEmailService().send({
    to: opts.to,
    category: "verification",
    subject: "Verify your email · Facilio One",
    actionUrl: url,
    text: `Hi ${opts.name}, verify your email: ${url}`,
    html: shell("Verify your email", `Hi ${opts.name}, please confirm your email address to secure your account.`, {
      label: "Verify email",
      url,
    }),
  });
}

export async function sendPasswordResetEmail(opts: { to: string; name: string; token: string }) {
  const url = links.resetPassword(opts.token);
  return getEmailService().send({
    to: opts.to,
    category: "password_reset",
    subject: "Reset your password · Facilio One",
    actionUrl: url,
    text: `Hi ${opts.name}, reset your password: ${url}`,
    html: shell(
      "Reset your password",
      `Hi ${opts.name}, we received a request to reset your password. This link expires shortly. If you didn't ask for this, you can ignore it.`,
      { label: "Reset password", url },
    ),
  });
}
