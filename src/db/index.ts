import "server-only";
import { Pool } from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

export const isDbConfigured = () => Boolean(process.env.DATABASE_URL);

let db: NodePgDatabase<typeof schema> | undefined;

/**
 * Lazily connect so builds without DATABASE_URL (local, previews) still work.
 * Works with any Postgres; on Neon use the pooled connection string.
 */
export function getDb() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  db ??= drizzle(new Pool({ connectionString: process.env.DATABASE_URL, max: 5 }), { schema });
  return db;
}

export { schema };
