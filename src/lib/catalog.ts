import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import lessonSeed from "@/content/seed/lessons.json";
import type { Catalog } from "@/lib/catalog-data";
import { build, catalogKinds, readCatalog, type Row } from "@/lib/catalog-read";
import { kindTag, TAG } from "@/lib/content-kinds";

/**
 * The course catalog from the database (content_entry rows of the catalog kinds): what lessons,
 * deep dives, war rooms, decisions and scenario sets exist, with their level, order and titles.
 * Admins add, edit, publish and retire them on /admin/content.
 *
 * getCatalog() is cached and tagged like the rest of the library, so pages stay static and every
 * admin change shows at once. If the database can't be read, the seed (src/content/seed/lessons.json)
 * is used, cached for a minute only.
 */

const seedRows = (): Row[] =>
  [...(lessonSeed.entries as unknown as (Row & { sort: number })[])].sort((a, b) => a.sort - b.sort).map((e) => ({ ...e, status: "published" }));

async function cachedCatalog(): Promise<Catalog> {
  "use cache";
  cacheLife("max");
  cacheTag(TAG, ...catalogKinds.map(kindTag));
  return (await readCatalog()) ?? build(seedRows());
}

async function seedCatalog(): Promise<Catalog> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG, ...catalogKinds.map(kindTag));
  return build(seedRows());
}

/**
 * The catalog for checking completions and XP: throws if the database can't be read, rather than
 * judge learners' progress against the seed (which lacks pages added on the admin page).
 */
export const getCatalogStrict = (): Promise<Catalog> => cachedCatalog();

/** The live catalog, for pages. Never throws: falls back to the seed if the database fails. */
export async function getCatalog(): Promise<Catalog> {
  try {
    return await cachedCatalog();
  } catch (e) {
    console.error("[catalog] reading the catalog failed, using the seed", e);
    return seedCatalog();
  }
}

/**
 * What the browser needs (XP checks, badges, the guided path): the catalog without summaries,
 * so every page doesn't carry them.
 */
export async function browserCatalog(): Promise<Catalog> {
  const cat = await getCatalogStrict();
  const slim = <T extends { summary: string }>(list: T[]) => list.map((x) => ({ ...x, summary: "" }));
  return {
    modules: slim(cat.modules),
    deepDives: slim(cat.deepDives),
    warRooms: slim(cat.warRooms),
    decisions: slim(cat.decisions),
    scenarioSets: slim(cat.scenarioSets),
    labs: slim(cat.labs),
    retired: cat.retired,
    retiredLevels: cat.retiredLevels,
  };
}
