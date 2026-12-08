#!/usr/bin/env node
// Recreate an empty database for the end-to-end suite.
//
// The API applies V001…V0nn and seeds the demo accounts when it starts, so this
// script only has to drop and recreate the schema. Run it, then start the API
// (or use `npm run test:e2e`, which does both).

import mysql from "mysql2/promise";
import { DB } from "./lib/env.ts";

export async function resetDatabase() {
  const connection = await mysql.createConnection({
    host: DB.host,
    port: DB.port,
    user: DB.user,
    password: DB.password,
    multipleStatements: true,
  });
  try {
    await connection.query(`DROP DATABASE IF EXISTS \`${DB.database}\``);
    await connection.query(
      `CREATE DATABASE \`${DB.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
  } finally {
    await connection.end();
  }
  console.log(`Database ${DB.database} recreated on ${DB.host}:${DB.port}.`);
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, "/")}`) {
  resetDatabase().catch((err) => {
    console.error("Could not reset the database:", err.message);
    console.error(`Check E2E_DB_HOST/PORT/USER/PASSWORD (now ${DB.host}:${DB.port} as ${DB.user}).`);
    process.exit(1);
  });
}
