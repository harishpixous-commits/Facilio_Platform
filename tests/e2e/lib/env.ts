// Shared configuration for the end-to-end suite.
//
// The demo accounts come from the seed migration (V011) and are turned into real
// users on the first API start (StartupSeeder). Passwords are never written into
// docs; override any of them with E2E_<ROLE>_PASSWORD when a demo password changes.

export const APP_URL = process.env.E2E_APP_URL ?? "http://127.0.0.1:5143";
export const API_BASE = `${APP_URL}/api/v1`;

export type Role = "owner" | "facilityManager" | "accountant" | "technician" | "viewer" | "admin";

export interface Account {
  email: string;
  password: string;
}

export const ACCOUNTS: Record<Role, Account> = {
  owner: {
    email: process.env.E2E_OWNER_EMAIL ?? "demo.owner@facilio.dev",
    password: process.env.E2E_OWNER_PASSWORD ?? "Owner@2026",
  },
  facilityManager: {
    email: process.env.E2E_FM_EMAIL ?? "demo.fm@facilio.dev",
    password: process.env.E2E_FM_PASSWORD ?? "Facility@2026",
  },
  accountant: {
    email: process.env.E2E_ACCOUNTANT_EMAIL ?? "demo.accountant@facilio.dev",
    password: process.env.E2E_ACCOUNTANT_PASSWORD ?? "Ledger@2026",
  },
  technician: {
    email: process.env.E2E_TECH_EMAIL ?? "demo.tech@facilio.dev",
    password: process.env.E2E_TECH_PASSWORD ?? "Fixit@2026",
  },
  viewer: {
    email: process.env.E2E_VIEWER_EMAIL ?? "demo.viewer@facilio.dev",
    password: process.env.E2E_VIEWER_PASSWORD ?? "Viewer@2026",
  },
  // The organisation's own owner account, created by the seeder from configuration.
  admin: {
    email: process.env.E2E_ADMIN_EMAIL ?? "owner@facilio.local",
    password: process.env.E2E_ADMIN_PASSWORD ?? "Facilio@123",
  },
};

export const DB = {
  host: process.env.E2E_DB_HOST ?? "127.0.0.1",
  port: Number(process.env.E2E_DB_PORT ?? 3306),
  user: process.env.E2E_DB_USER ?? "facilio",
  password: process.env.E2E_DB_PASSWORD ?? "facilio_local",
  database: process.env.E2E_DB_NAME ?? "facilio_e2e",
};

/** A short unique suffix so repeated runs never collide on numbers or names. */
export function unique(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
}

/** A date-only string (YYYY-MM-DD) offset from today. */
export function dayOffset(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
