// Applies database migrations in ./drizzle before `next build`, then inserts the content seed.
// Skips quietly when DATABASE_URL isn't set, so builds without a database still work.
import { readFileSync } from "node:fs";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

/**
 * Inserts library entries (incidents, errors, release notes) from src/content/seed/library.json whose
 * kind and slug aren't in content_entry yet. Never overwrites a row: after the first insert, the
 * database is the source of truth (edited on /admin/content), and a retired seed entry stays retired.
 */
async function seedContent(pool) {
  const { seededAt, entries } = JSON.parse(readFileSync(new URL("../src/content/seed/library.json", import.meta.url), "utf8"));
  const at = new Date(`${seededAt}T00:00:00Z`);
  let added = 0;
  for (const e of entries) {
    const r = await pool.query(
      `insert into content_entry (kind, slug, status, source, title, summary, meta, body, sort, created_at, updated_at, published_at)
       values ($1, $2, 'published', 'seed', $3, $4, $5, $6, $7, $8, $8, $8)
       on conflict (kind, slug) do nothing`,
      [e.kind, e.slug, e.title, e.summary, JSON.stringify(e.meta), e.body, e.sort, at],
    );
    added += r.rowCount ?? 0;
  }
  console.log(`[migrate] Content seed: ${added} new of ${entries.length}.`);
}

if (!process.env.DATABASE_URL) {
  console.log("[migrate] DATABASE_URL not set, skipping database migrations.");
} else {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  await seedContent(pool);
  await pool.end();
  console.log("[migrate] Database is up to date.");
}
