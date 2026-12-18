// Checks that every lesson, deep dive, war room, decision and scenario set in src/content/registry.ts
// has a body of the matching kind in src/content/seed/lessons.json (and no stray entries).
// Run: node --experimental-strip-types scripts/check-lessons.ts
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";

const registry = await import(pathToFileURL(path.resolve("src/content/registry.ts")).href);
const seed: { entries: { kind: string; slug: string; body: string }[] } = JSON.parse(readFileSync("src/content/seed/lessons.json", "utf8"));
const lists: Record<string, { slug: string }[]> = {
  module: registry.modules,
  "deep-dive": registry.deepDives,
  "war-room": registry.warRooms,
  decision: registry.decisions,
  scenario: registry.scenarioSets,
};
const have = new Set(seed.entries.filter((e) => e.body.trim()).map((e) => `${e.kind}/${e.slug}`));
const want = new Set(Object.entries(lists).flatMap(([kind, list]) => list.map((x) => `${kind}/${x.slug}`)));
const missing = [...want].filter((k) => !have.has(k));
const stray = [...have].filter((k) => !want.has(k));
for (const k of missing) console.error(`missing body: ${k}`);
for (const k of stray) console.error(`body with no registry entry: ${k}`);
console.log(`${want.size} course pages, ${missing.length} missing, ${stray.length} stray`);
if (missing.length || stray.length) process.exit(1);
