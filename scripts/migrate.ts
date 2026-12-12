/**
 * Apply migrations to the production database (Supabase).
 * Usage: DATABASE_URL=postgres://... npm run db:migrate
 * The app never migrates a remote database by itself.
 */
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { MIGRATIONS } from "../src/db/client";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
const pool = new Pool({ connectionString: url, max: 1 });
await migrate(drizzle(pool), { migrationsFolder: MIGRATIONS });
await pool.end();
console.log("Migrations applied.");
