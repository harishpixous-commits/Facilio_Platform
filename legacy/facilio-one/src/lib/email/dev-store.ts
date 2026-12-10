import { promises as fs } from "node:fs";
import path from "node:path";

/**
 * File-backed Dev Mailbox. DEV/PREVIEW ONLY — hard-guarded so it can never run
 * in production. In production a real EmailService provider is required (see
 * assertEmailReadyForProduction in ./index).
 */

export type DevMail = {
  id: string;
  to: string;
  subject: string;
  category: string;
  html: string;
  text: string;
  actionUrl?: string;
  createdAt: string;
};

export function isDevMailboxEnabled(): boolean {
  return process.env.NODE_ENV !== "production";
}

function mailboxDir(): string {
  return path.join(process.cwd(), process.env.STORAGE_DIR || ".storage", "mailbox");
}

export async function saveDevMail(mail: DevMail): Promise<void> {
  if (!isDevMailboxEnabled()) return;
  try {
    const dir = mailboxDir();
    await fs.mkdir(dir, { recursive: true });
    // Colons/dots from the ISO timestamp are illegal in Windows filenames — sort
    // is by `createdAt` in file content, so the filename only needs to be unique.
    await fs.writeFile(path.join(dir, `${mail.id}.json`), JSON.stringify(mail, null, 2), "utf8");
  } catch (e) {
    // Never let a mailbox write break the calling flow (e.g. approval).
    console.error("[dev-mailbox] failed to write mail", e);
  }
}

export async function listDevMails(): Promise<DevMail[]> {
  if (!isDevMailboxEnabled()) return [];
  const dir = mailboxDir();
  try {
    const files = await fs.readdir(dir);
    const mails = await Promise.all(
      files
        .filter((f) => f.endsWith(".json"))
        .map(async (f) => JSON.parse(await fs.readFile(path.join(dir, f), "utf8")) as DevMail),
    );
    return mails.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export async function clearDevMails(): Promise<void> {
  if (!isDevMailboxEnabled()) return;
  const dir = mailboxDir();
  try {
    const files = await fs.readdir(dir);
    await Promise.all(files.map((f) => fs.unlink(path.join(dir, f)).catch(() => {})));
  } catch {
    /* nothing to clear */
  }
}
