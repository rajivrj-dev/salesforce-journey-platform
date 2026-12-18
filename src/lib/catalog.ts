import "server-only";
import { asc, inArray, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb, isDbConfigured, schema } from "@/db";
import lessonSeed from "@/content/seed/lessons.json";
import type { Difficulty } from "@/content/registry";
import { labsInCode, sortModules, type Catalog, type CatalogKind } from "@/lib/catalog-data";
import { kindTag, TAG } from "@/lib/content-store";

/**
 * The course catalog from the database (content_entry rows of the catalog kinds): what lessons,
 * deep dives, war rooms, decisions and scenario sets exist, with their level, order and titles.
 * Admins add, edit, publish and retire them on /admin/content.
 *
 * getCatalog() is cached and tagged like the rest of the library, so pages stay static and every
 * admin change shows at once. If the database can't be read, the seed (src/content/seed/lessons.json)
 * is used, cached for a minute only.
 */

export const catalogKinds: CatalogKind[] = ["module", "deep-dive", "war-room", "decision", "scenario"];

type Row = { kind: string; slug: string; status: string; title: string; summary: string; meta: Record<string, unknown>; wasPublished?: boolean };

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);
const num = (v: unknown, fallback = 0) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || fallback);
const difficulties: Difficulty[] = ["Beginner", "Intermediate", "Expert"];

/**
 * Builds the catalog from rows already in display order. Never-published drafts are ignored; retired
 * entries, and drafts that were live before, only keep their completions counting.
 */
function build(rows: Row[]): Catalog {
  const cat: Catalog = { modules: [], deepDives: [], warRooms: [], decisions: [], scenarioSets: [], labs: labsInCode, retired: [] };
  for (const r of rows) {
    if (r.status === "retired" || (r.status === "draft" && r.wasPublished)) {
      cat.retired.push(`${r.kind}:${r.slug}`);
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

const seedRows = (): Row[] =>
  [...(lessonSeed.entries as unknown as (Row & { sort: number })[])].sort((a, b) => a.sort - b.sort).map((e) => ({ ...e, status: "published" }));

async function readCatalog(): Promise<Catalog> {
  if (!isDbConfigured()) return build(seedRows());
  const { contentEntry: c } = schema;
  const rows = await getDb()
    .select({ kind: c.kind, slug: c.slug, status: c.status, title: c.title, summary: c.summary, meta: c.meta, wasPublished: sql<boolean>`${c.publishedAt} is not null` })
    .from(c)
    .where(inArray(c.kind, catalogKinds))
    .orderBy(asc(c.sort), asc(c.createdAt), asc(c.slug));
  return build(rows);
}

async function cachedCatalog(): Promise<Catalog> {
  "use cache";
  cacheLife("max");
  cacheTag(TAG, ...catalogKinds.map(kindTag));
  return readCatalog();
}

async function seedCatalog(): Promise<Catalog> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG, ...catalogKinds.map(kindTag));
  return build(seedRows());
}

/** The live catalog. Never throws: falls back to the seed if the database fails. */
export async function getCatalog(): Promise<Catalog> {
  try {
    return await cachedCatalog();
  } catch (e) {
    console.error("[catalog] reading the catalog failed, using the seed", e);
    return seedCatalog();
  }
}

/**
 * For the proxy (src/proxy.ts), which gates Pro pages on every request: the catalog kept in memory
 * for a minute, so a new page's level is known without a database read per request.
 */
let proxyMemo: { at: number; cat: Promise<Catalog> } | null = null;
export function catalogForProxy(): Promise<Catalog> {
  if (!proxyMemo || Date.now() - proxyMemo.at > 60_000) {
    const cat = readCatalog().catch((e) => {
      console.error("[catalog] proxy read failed, using the seed", e);
      proxyMemo = null;
      return build(seedRows());
    });
    proxyMemo = { at: Date.now(), cat };
  }
  return proxyMemo.cat;
}

/**
 * What the browser needs (XP checks, badges, the guided path): the catalog without summaries,
 * so every page doesn't carry them.
 */
export async function browserCatalog(): Promise<Catalog> {
  const cat = await getCatalog();
  const slim = <T extends { summary: string }>(list: T[]) => list.map((x) => ({ ...x, summary: "" }));
  return {
    modules: slim(cat.modules),
    deepDives: slim(cat.deepDives),
    warRooms: slim(cat.warRooms),
    decisions: slim(cat.decisions),
    scenarioSets: slim(cat.scenarioSets),
    labs: slim(cat.labs),
    retired: cat.retired,
  };
}
