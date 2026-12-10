import { promises as fs } from "node:fs";
import path from "node:path";
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";

/**
 * Document storage behind an interface. Local adapter for dev (private folder,
 * never publicly served); an object-storage adapter (S3-compatible, private
 * bucket, presigned URLs) is added for production. Downloads always go through
 * a signed, short-lived, permission-checked route — files are never served
 * from a public path.
 */

export const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export interface StorageService {
  put(key: string, data: Buffer): Promise<void>;
  get(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
}

function storageRoot(): string {
  return path.join(process.cwd(), process.env.STORAGE_DIR || ".storage", "docs");
}

class LocalStorageAdapter implements StorageService {
  private resolve(key: string): string {
    // Prevent path traversal: keys are our own generated keys, but be safe.
    const clean = key.replace(/\.\.+/g, "").replace(/^[/\\]+/, "");
    return path.join(storageRoot(), clean);
  }
  async put(key: string, data: Buffer): Promise<void> {
    const full = this.resolve(key);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, data);
  }
  async get(key: string): Promise<Buffer> {
    return fs.readFile(this.resolve(key));
  }
  async delete(key: string): Promise<void> {
    await fs.unlink(this.resolve(key)).catch(() => {});
  }
  async exists(key: string): Promise<boolean> {
    try {
      await fs.access(this.resolve(key));
      return true;
    } catch {
      return false;
    }
  }
}

export function getStorageService(): StorageService {
  const provider = process.env.STORAGE_PROVIDER ?? "local";
  if (provider === "local") return new LocalStorageAdapter();
  throw new Error(`Storage provider '${provider}' is not configured yet.`);
}

// ---- Upload validation ---------------------------------------------------

export function validateUpload(file: { name: string; type: string; size: number }): string | null {
  if (!ALLOWED_MIME.has(file.type)) {
    return `Unsupported file type. Allowed: PDF, PNG, JPG, WEBP.`;
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return `File too large. Maximum ${(MAX_UPLOAD_BYTES / (1024 * 1024)).toFixed(0)} MB.`;
  }
  return null;
}

export function makeStorageKey(prefix: string, fileName: string): string {
  const safe = fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-60);
  return `${prefix}/${new Date().getFullYear()}/${randomUUID()}-${safe}`;
}

export function checksum(data: Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

// ---- Signed download URLs ------------------------------------------------

function signingSecret(): string {
  return process.env.SESSION_SECRET || "insecure-dev-secret";
}

export function signDownloadUrl(storageKey: string, ttlSeconds = 300): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = createHmac("sha256", signingSecret()).update(`${storageKey}.${exp}`).digest("hex");
  const params = new URLSearchParams({ key: storageKey, exp: String(exp), sig });
  return `/api/documents/download?${params.toString()}`;
}

export function verifyDownloadSig(storageKey: string, exp: string, sig: string): boolean {
  const expNum = Number(exp);
  if (!Number.isFinite(expNum) || expNum < Math.floor(Date.now() / 1000)) return false;
  const expected = createHmac("sha256", signingSecret()).update(`${storageKey}.${exp}`).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
  } catch {
    return false;
  }
}

// ---- Malware scanning hook -----------------------------------------------

export type ScanResult = "clean" | "infected" | "skipped";

export interface ScanService {
  scan(data: Buffer, meta: { fileName: string; mime: string }): Promise<ScanResult>;
}

/** Dev no-op scanner. Production wires ClamAV / a provider behind this hook. */
class NoopScanAdapter implements ScanService {
  async scan(): Promise<ScanResult> {
    return "skipped";
  }
}

export function getScanService(): ScanService {
  return new NoopScanAdapter();
}
