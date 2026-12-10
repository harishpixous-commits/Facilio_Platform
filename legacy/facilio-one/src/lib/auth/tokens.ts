import { createHash, randomBytes } from "node:crypto";

/**
 * Opaque bearer tokens for sessions, invitations, email verification and
 * password resets. The raw token is given to the client (cookie / link) once;
 * only its SHA-256 hash is stored, so a DB leak cannot be replayed.
 */
export function generateToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
