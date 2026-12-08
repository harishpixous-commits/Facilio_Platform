// Direct MySQL access, used only for things the API deliberately cannot do from
// outside: clearing a lockout before a test, and counting rows to prove a job did
// not duplicate work. Product behaviour is always asserted through the API.

import mysql, { type Pool } from "mysql2/promise";
import { DB } from "./env";

let pool: Pool | undefined;

export function db(): Pool {
  pool ??= mysql.createPool({ ...DB, connectionLimit: 4, waitForConnections: true });
  return pool;
}

export async function query<T = any>(sql: string, params: unknown[] = []): Promise<T[]> {
  const [rows] = await db().query(sql, params);
  return rows as T[];
}

export async function scalar<T = number>(sql: string, params: unknown[] = []): Promise<T> {
  const rows = await query<any>(sql, params);
  if (!rows.length) return 0 as T;
  return Object.values(rows[0])[0] as T;
}

/** Clear a lockout so a test that locks an account does not poison the rest. */
export async function unlock(email: string): Promise<void> {
  await db().execute(
    "UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE email = ?",
    [email],
  );
}

export async function closeDb(): Promise<void> {
  await pool?.end();
  pool = undefined;
}
