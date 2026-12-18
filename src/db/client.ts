import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import * as schema from "./schema";

/** Any Postgres-backed Drizzle database: Supabase in production, PGlite in
 *  development and tests. Repo code only ever sees this type. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export const MIGRATIONS = path.join(process.cwd(), "drizzle");

/**
 * PGlite: real Postgres compiled to WebAssembly, running in this process.
 * `dataDir` is a folder on disk, or omitted for an in-memory database (tests).
 * Migrations run on open — there is no separate server to prepare.
 */
export async function createPgliteDb(dataDir?: string): Promise<Db> {
  if (dataDir) fs.mkdirSync(dataDir, { recursive: true });
  const client = new PGlite(dataDir);
  const db = drizzlePglite(client, { schema });
  await migratePglite(db, { migrationsFolder: MIGRATIONS });
  return db as unknown as Db;
}

/**
 * A Postgres server (Supabase). Migrations are NOT run here: production schema
 * changes go through `npm run db:migrate`, on purpose, never as a side effect
 * of a page load.
 */
export function createPgDb(url: string): Db {
  const pool = new Pool({ connectionString: url, max: 5 });
  return drizzlePg(pool, { schema }) as unknown as Db;
}

// One database per process. Kept on globalThis so `next dev` hot reloads do
// not open a second PGlite on the same folder.
const g = globalThis as { __churchOpsDb?: Promise<Db> };

export type DbChoice = { kind: "postgres"; url: string } | { kind: "pglite" };

/**
 * Which database to open. Pure, so every branch is testable.
 * - DATABASE_URL set → Postgres.
 * - Production without DATABASE_URL → error, unless DB_MODE=local (only the
 *   e2e run sets it). A silent PGlite on a serverless host would lose data.
 * - Otherwise (development, tests) → PGlite.
 */
export function chooseDb(env: {
  NODE_ENV?: string;
  DATABASE_URL?: string;
  DB_MODE?: string;
}): DbChoice {
  if (env.DATABASE_URL) return { kind: "postgres", url: env.DATABASE_URL };
  if (env.NODE_ENV === "production" && env.DB_MODE !== "local") {
    throw new Error("DATABASE_URL is not set");
  }
  return { kind: "pglite" };
}

/** See `chooseDb`. PGlite lives in PGLITE_DIR (default data/pglite, gitignored). */
export function getDb(): Promise<Db> {
  if (!g.__churchOpsDb) {
    // Throws before caching, so a missing URL is reported on every call.
    const choice = chooseDb(process.env);
    g.__churchOpsDb =
      choice.kind === "postgres"
        ? Promise.resolve(createPgDb(choice.url))
        : createPgliteDb(process.env.PGLITE_DIR ?? path.join(process.cwd(), "data", "pglite"));
  }
  return g.__churchOpsDb;
}

/** Postgres unique_violation, whether raised directly or wrapped by Drizzle. */
export function isUniqueViolation(err: unknown): boolean {
  for (let e = err as { code?: string; cause?: unknown } | undefined; e; e = e.cause as typeof e) {
    if (e.code === "23505") return true;
  }
  return false;
}
