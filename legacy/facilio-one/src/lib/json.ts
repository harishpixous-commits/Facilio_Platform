/**
 * Helpers for JSON stored in String columns (SQLite has no Json type).
 * These centralise (de)serialisation so the rest of the app treats the fields
 * as typed objects. When we migrate to Postgres these columns become jsonb and
 * these helpers become pass-throughs.
 */

export function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (value == null || value === "") return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function parseJsonOrNull<T>(value: string | null | undefined): T | null {
  if (value == null || value === "") return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export function toJson(value: unknown): string {
  return JSON.stringify(value ?? null);
}

export function toJsonOrNull(value: unknown): string | null {
  if (value == null) return null;
  return JSON.stringify(value);
}
