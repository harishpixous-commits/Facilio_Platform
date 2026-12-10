import { randomBytes, scrypt as _scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(_scrypt);

/**
 * Password hashing behind a small interface so the algorithm can be swapped.
 * We use scrypt (memory-hard, built into Node — no native build step, works on
 * Windows/Node 18 out of the box). Production can move to argon2id behind the
 * same PasswordHasher interface without touching call sites.
 *
 * Stored format: scrypt$N$r$p$saltHex$hashHex
 */
export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, stored: string): Promise<boolean>;
}

const N = 16384;
const R = 8;
const P = 1;
const KEYLEN = 64;

export const scryptHasher: PasswordHasher = {
  async hash(password: string): Promise<string> {
    const salt = randomBytes(16);
    const derived = (await scrypt(password, salt, KEYLEN)) as Buffer;
    return `scrypt$${N}$${R}$${P}$${salt.toString("hex")}$${derived.toString("hex")}`;
  },

  async verify(password: string, stored: string): Promise<boolean> {
    try {
      const parts = stored.split("$");
      if (parts.length !== 6 || parts[0] !== "scrypt") return false;
      const salt = Buffer.from(parts[4], "hex");
      const expected = Buffer.from(parts[5], "hex");
      const derived = (await scrypt(password, salt, expected.length)) as Buffer;
      return timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  },
};

export const hashPassword = (p: string) => scryptHasher.hash(p);
export const verifyPassword = (p: string, stored: string) => scryptHasher.verify(p, stored);

/** Lightweight password strength gate used by activation/reset forms. */
export function passwordIssues(password: string): string[] {
  const issues: string[] = [];
  if (password.length < 10) issues.push("Use at least 10 characters.");
  if (!/[a-z]/.test(password)) issues.push("Add a lowercase letter.");
  if (!/[A-Z]/.test(password)) issues.push("Add an uppercase letter.");
  if (!/[0-9]/.test(password)) issues.push("Add a number.");
  return issues;
}
