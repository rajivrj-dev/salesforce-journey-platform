// Applies database migrations in ./drizzle before `next build`.
// Skips quietly when DATABASE_URL isn't set, so builds without a database still work.
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

if (!process.env.DATABASE_URL) {
  console.log("[migrate] DATABASE_URL not set, skipping database migrations.");
} else {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  await pool.end();
  console.log("[migrate] Database is up to date.");
}
