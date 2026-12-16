// Checks Scenario Labs: every registry entry has a body and vice versa, 4 options with exactly
// one "best", real level slugs, and that the best option isn't a length giveaway.
// Run: node --experimental-strip-types scripts/check-labs.ts
import { readdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";

const dir = path.resolve("src/content/labs");
const registry = readFileSync("src/content/registry.ts", "utf8");
const block = registry.slice(registry.indexOf("export const labs: LabEntry[]"), registry.indexOf("export const labsForLevel"));
const entries = [...block.matchAll(/slug: "([a-z0-9-]+)", track: "([a-z-]+)", level: "([a-z0-9-]+)"/g)].map((m) => ({ slug: m[1], track: m[2], level: m[3] }));
const levelSlugs = ["fundamentals", "admin", "platform-developer-1", "platform-developer-2", "architect-thinking", "war-rooms", "domain-architectures", "mock-project"];
const trackLevels: Record<string, string[]> = {
  foundation: levelSlugs.slice(0, 3),
  "ai-flaw": levelSlugs.slice(3, 5),
  "agent-guardrail": levelSlugs.slice(5),
};
const bank = readFileSync("src/lib/lab-bank.ts", "utf8");

let errors = 0;
let bestLongest = 0;
const positions = [0, 0, 0, 0];
const fail = (slug: string, m: string) => (errors++, console.error(`✗ ${slug}: ${m}`));
const bodies = new Set<string>();

for (const file of readdirSync(dir).filter((f) => f.endsWith(".ts") && f !== "types.ts")) {
  const { lab } = await import(pathToFileURL(path.join(dir, file)).href);
  const slug = file.replace(/\.ts$/, "");
  bodies.add(slug);
  if (lab.slug !== slug) fail(slug, `slug "${lab.slug}" doesn't match the file name`);
  if (!bank.includes(`@/content/labs/${slug}"`)) fail(slug, "not imported in src/lib/lab-bank.ts");
  const entry = entries.find((e) => e.slug === slug);
  if (!entry) fail(slug, "no registry entry in labs[]");
  else {
    if (!levelSlugs.includes(entry.level)) fail(slug, `unknown level ${entry.level}`);
    if (!trackLevels[entry.track]?.includes(entry.level)) fail(slug, `track ${entry.track} doesn't cover level ${entry.level}`);
  }
  if (lab.options.length !== 4) fail(slug, `${lab.options.length} options`);
  const best = lab.options.findIndex((o: { verdict: string }) => o.verdict === "best");
  if (lab.options.filter((o: { verdict: string }) => o.verdict === "best").length !== 1) fail(slug, "needs exactly one best option");
  if (entry?.track === "foundation" && !lab.mentalModel?.length) fail(slug, "foundation labs need a mental model");
  const lens = lab.options.map((o: { label: string }) => o.label.length);
  const others = lens.filter((_: number, i: number) => i !== best);
  if (lens[best] >= Math.max(...others)) bestLongest++;
  if (lens[best] > Math.max(...others) * 1.25) console.warn(`! ${slug}: best option is much longer (${lens[best]} vs ${Math.max(...others)})`);
  positions[best]++;
}
for (const e of entries) if (!bodies.has(e.slug)) fail(e.slug, "registry entry has no body file");

const n = bodies.size;
console.log(`${n} labs, ${errors} errors. Best option is the longest in ${Math.round((bestLongest / n) * 100)}%. Best position A-D: ${positions.join(" / ")}`);
if (n >= 8 && bestLongest / n > 0.35) console.warn("! The best option is the longest too often. Lengthen some distractors.");
process.exit(errors ? 1 : 0);
