import "server-only";
import { asc, inArray, sql } from "drizzle-orm";
import { getDb, isDbConfigured, schema } from "@/db";
import type { Difficulty } from "@/content/registry";
import { labsInCode, sortModules, type Catalog, type CatalogKind } from "@/lib/catalog-data";

/**
 * Reads the course catalog from the database, uncached. Kept free of next/cache, the seed and the
 * content store, so the proxy can import it cheaply. Most code wants getCatalog() (src/lib/catalog.ts).
 */

export const catalogKinds: CatalogKind[] = ["module", "deep-dive", "war-room", "decision", "scenario"];

export type Row = { kind: string; slug: string; status: string; title: string; summary: string; meta: Record<string, unknown>; wasPublished?: boolean };

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);
const num = (v: unknown, fallback = 0) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || fallback);
const difficulties: Difficulty[] = ["Beginner", "Intermediate", "Expert"];

/**
 * Builds the catalog from rows already in display order. Never-published drafts are ignored; retired
 * entries, and drafts that were live before, only keep their completions counting.
 */
export function build(rows: Row[]): Catalog {
  const cat: Catalog = { modules: [], deepDives: [], warRooms: [], decisions: [], scenarioSets: [], labs: labsInCode, retired: [], retiredLevels: {} };
  for (const r of rows) {
    if (r.status === "retired" || (r.status === "draft" && r.wasPublished)) {
      cat.retired.push(`${r.kind}:${r.slug}`);
      if (typeof r.meta?.level === "string") cat.retiredLevels[`${r.kind}:${r.slug}`] = r.meta.level;
      continue;
    }
    if (r.status !== "published") continue;
    const base = { slug: r.slug, title: r.title, summary: r.summary };
    const m = r.meta ?? {};
    switch (r.kind) {
      case "module":
        cat.modules.push({ ...base, level: str(m.level), number: num(m.number) });
        break;
      case "deep-dive":
        cat.deepDives.push({
          ...base,
          level: str(m.level),
          module: str(m.module),
          minutes: num(m.minutes, 8),
          tags: Array.isArray(m.tags) ? m.tags.filter((t): t is string => typeof t === "string") : [],
        });
        break;
      case "war-room":
        cat.warRooms.push({ ...base, number: num(m.number) });
        break;
      case "decision":
        cat.decisions.push(base);
        break;
      case "scenario":
        cat.scenarioSets.push({ ...base, difficulty: difficulties.includes(m.difficulty as Difficulty) ? (m.difficulty as Difficulty) : "Beginner" });
        break;
    }
  }
  cat.modules = sortModules(cat.modules);
  cat.warRooms.sort((a, b) => a.number - b.number);
  return cat;
}

/** null without a database. Throws if the read fails. */
export async function readCatalog(): Promise<Catalog | null> {
  if (!isDbConfigured()) return null;
  const { contentEntry: c } = schema;
  const rows = await getDb()
    .select({ kind: c.kind, slug: c.slug, status: c.status, title: c.title, summary: c.summary, meta: c.meta, wasPublished: sql<boolean>`${c.publishedAt} is not null` })
    .from(c)
    .where(inArray(c.kind, catalogKinds))
    .orderBy(asc(c.sort), asc(c.createdAt), asc(c.slug));
  return build(rows);
}


/**
 * For the proxy (src/proxy.ts), which gates Pro pages on every request: the catalog kept in memory
 * for a minute, so a page's level is known without a database read per request. If a read fails, the
 * last good copy is kept; with none, an empty catalog, and unknown deep dives and labs count as Pro.
 */
let proxyMemo: { at: number; cat: Catalog } | null = null;
const EMPTY: Catalog = { modules: [], deepDives: [], warRooms: [], decisions: [], scenarioSets: [], labs: labsInCode, retired: [], retiredLevels: {} };
export async function catalogForProxy(): Promise<Catalog> {
  if (proxyMemo && Date.now() - proxyMemo.at < 60_000) return proxyMemo.cat;
  try {
    const cat = (await readCatalog()) ?? EMPTY;
    proxyMemo = { at: Date.now(), cat };
    return cat;
  } catch (e) {
    console.error("[catalog] proxy read failed", e);
    return proxyMemo?.cat ?? EMPTY;
  }
}
