/**
 * The course catalog: lessons (modules), deep dives, war rooms, decisions, scenario sets and labs.
 * Client-safe types and helpers. The server loads it from the database with getCatalog()
 * (src/lib/catalog.ts) and passes it to the browser through the progress provider.
 *
 * Levels stay in code (src/content/registry.ts): ranks, exams and the Pro paywall are built on them.
 */
import { labs as codeLabs, levels, type DeepDiveEntry, type Decision, type LabEntry, type Module, type ScenarioSet, type WarRoom } from "@/content/registry";

export type Catalog = {
  modules: Module[];
  deepDives: DeepDiveEntry[];
  warRooms: WarRoom[];
  decisions: Decision[];
  scenarioSets: ScenarioSet[];
  labs: LabEntry[];
  /**
   * Activity ids ("module:old-slug") of retired entries: no longer listed, but completions of them
   * still count, so retiring a page never takes XP away from learners.
   */
  retired: string[];
  /** Level of each retired lesson and deep dive, so the Pro check still knows them. */
  retiredLevels: Record<string, string>;
};

export type CatalogKind = "module" | "deep-dive" | "war-room" | "decision" | "scenario";

const levelNumber = new Map(levels.map((l) => [l.slug, l.number]));

/** Modules in course order: by level, then module number. */
export const sortModules = (list: Module[]) =>
  [...list].sort((a, b) => (levelNumber.get(a.level) ?? 99) - (levelNumber.get(b.level) ?? 99) || a.number - b.number);

export const modulesForLevel = (cat: Catalog, level: string) => cat.modules.filter((m) => m.level === level);
export const deepDivesForModule = (cat: Catalog, module: string) => cat.deepDives.filter((d) => d.module === module);
export const labsForLevel = (cat: Catalog, level: string) => cat.labs.filter((l) => l.level === level);

/** Labs stay in code until they move to the database. */
export const labsInCode = codeLabs;
