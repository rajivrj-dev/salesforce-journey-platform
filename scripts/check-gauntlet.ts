// Checks Gauntlet trials: ids, branching, timings, option rules, and answer-length balance
// (the right option must not give itself away by being the longest).
// Run: node --experimental-strip-types scripts/check-gauntlet.ts
import { readdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";

type Option = { label: string; correct?: boolean; score?: number; fatal?: boolean; next?: string; consequence?: string; explanation: string };
type Item = { id: string; kind: "single" | "multi" | "order"; prompt: string; options: Option[]; points: number };
type Stage = { id: string; title: string; minutes: number; briefing: string; items: Item[]; next?: string; lesson: string };
type Trial = { slug: string; start: string; stages: Stage[]; sources: { label: string; url: string }[] };

const PASS_PCT = 85;
const { gauntletTrials } = await import(pathToFileURL(path.resolve("src/content/gauntlet/catalog.ts")).href);
const dir = path.resolve("src/content/gauntlet/trials");
let errors = 0;
const ids = new Set<string>();
let singles = 0;
let correctLongest = 0;
let multiItems = 0;
let multiCorrectLonger = 0;

for (const file of readdirSync(dir).filter((f) => f.endsWith(".ts"))) {
  const trial: Trial = (await import(pathToFileURL(path.join(dir, file)).href)).default;
  const fail = (m: string) => (errors++, console.error(`✗ ${trial.slug}: ${m}`));
  const meta = gauntletTrials.find((t: { slug: string }) => t.slug === trial.slug);
  if (!meta) fail("not listed in catalog.ts");
  if (file !== `${trial.slug}.ts`) fail(`file name ${file} doesn't match slug`);
  if (!trial.sources.length) fail("no sources");
  const stages = new Map(trial.stages.map((s) => [s.id, s]));
  const itemMax = (i: Item) => (i.kind === "single" ? Math.max(...i.options.map((o) => o.score ?? (o.correct ? i.points : 0))) : i.points);
  const stageMax = (s: Stage) => s.items.reduce((n, i) => n + itemMax(i), 0);

  for (const s of trial.stages) {
    for (const id of [s.id, ...s.items.map((i) => i.id)]) {
      if (ids.has(id)) fail(`duplicate id ${id}`);
      ids.add(id);
    }
    if (!s.lesson || !s.briefing) fail(`${s.id}: needs a briefing and a lesson`);
    if (s.next && !stages.has(s.next)) fail(`${s.id}: next ${s.next} doesn't exist`);
    const decisions = s.items.filter((i) => i.options.some((o) => o.next));
    if (decisions.length > 1) fail(`${s.id}: more than one decision`);
    if (decisions.length && s.next) fail(`${s.id}: has a decision and a fixed next`);
    for (const i of s.items) {
      const f = (m: string) => fail(`${i.id}: ${m}`);
      if (i.options.length < 4) f("needs at least 4 options");
      if (i.options.some((o) => !o.explanation?.trim() || !o.label.trim())) f("every option needs a label and an explanation");
      if (i.points <= 0) f("points must be positive");
      const isDecision = decisions.includes(i);
      if (i.kind !== "single" && i.options.some((o) => o.score !== undefined || o.next || o.consequence)) f("score/next/consequence are for single items only");
      if (i.kind === "single") {
        const scores = i.options.map((o) => o.score ?? (o.correct ? i.points : 0));
        const best = Math.max(...scores);
        if (best !== i.points) f("best option must score the item's points");
        if (scores.filter((v) => v === best).length !== 1) f("needs exactly one best option");
        if (isDecision) {
          if (i.options.some((o) => !o.next || !stages.has(o.next) || !o.consequence)) f("every decision option needs a real next stage and a consequence");
          if (i.options.some((o) => o.correct)) f("decisions use score, not correct");
        } else if (i.options.filter((o) => o.correct).length !== 1) f("needs exactly one correct option");
        // Balance: is the best option the strictly longest?
        const lens = i.options.map((o) => o.label.length);
        const b = scores.indexOf(best);
        singles++;
        if (lens[b] > Math.max(...lens.filter((_, k) => k !== b))) correctLongest++;
      }
      if (i.kind === "multi") {
        const right = i.options.filter((o) => o.correct).length;
        if (right < 2 || i.options.length - right < 2) f("multi needs at least 2 right and 2 wrong options");
        const avg = (xs: Option[]) => xs.reduce((n, o) => n + o.label.length, 0) / xs.length;
        multiItems++;
        if (avg(i.options.filter((o) => o.correct)) > avg(i.options.filter((o) => !o.correct)) * 1.35) multiCorrectLonger++;
      }
      if (i.kind === "order" && i.options.some((o) => o.correct || o.fatal)) f("order items don't use correct or fatal");
    }
  }

  // Walk every path.
  const paths: string[][] = [];
  const walk = (id: string, p: string[]) => {
    const s = stages.get(id);
    if (!s) return fail(`missing stage ${id}`);
    if (p.includes(id)) return fail(`loop at ${id}`);
    const here = [...p, id];
    const d = s.items.find((i) => i.options.some((o) => o.next));
    const nexts = d ? [...new Set(d.options.map((o) => o.next!))] : s.next ? [s.next] : [];
    if (!nexts.length) paths.push(here);
    for (const n of nexts) walk(n, here);
  };
  walk(trial.start, []);
  const reached = new Set(paths.flat());
  for (const s of trial.stages) if (!reached.has(s.id)) fail(`${s.id} is unreachable`);
  const best = Math.max(...paths.map((p) => p.reduce((n, id) => n + stageMax(stages.get(id)!), 0)));
  for (const p of paths) {
    if (meta && p.length !== meta.stages) fail(`path ${p.join(" → ")} has ${p.length} stages, catalog says ${meta.stages}`);
    const minutes = p.reduce((n, id) => n + stages.get(id)!.minutes, 0);
    if (meta && minutes !== meta.minutes) fail(`path ${p.join(" → ")} takes ${minutes} min, catalog says ${meta.minutes}`);
    // On this path a decision can only have scored what its options leading here score.
    const max = p.reduce((n, id, k) => {
      const s = stages.get(id)!;
      return (
        n +
        s.items.reduce((m, i) => {
          if (!i.options.some((o) => o.next)) return m + itemMax(i);
          return m + Math.max(...i.options.filter((o) => o.next === p[k + 1]).map((o) => o.score ?? 0));
        }, 0)
      );
    }, 0);
    const note = max * 100 < best * PASS_PCT ? "  (can't pass on this path)" : "";
    console.log(`  ${trial.slug}: ${p.join(" → ")}  best ${max}/${best} (${Math.round((max / best) * 100)}%)${note}`);
  }
  console.log(`✓ ${trial.slug}: ${trial.stages.length} stages, ${paths.length} paths, pass mark ${Math.ceil((best * PASS_PCT) / 100)}/${best}`);
}

for (const t of gauntletTrials)
  if (!readdirSync(dir).includes(`${t.slug}.ts`)) {
    errors++;
    console.error(`✗ catalog lists ${t.slug} but no trial file`);
  }

const pct = Math.round((correctLongest / singles) * 100);
console.log(`Single-choice items: ${singles}; best option is the longest in ${correctLongest} (${pct}%, target ≤ 30%).`);
console.log(`Multi-select items: ${multiItems}; right options noticeably longer in ${multiCorrectLonger}.`);
if (pct > 30) {
  errors++;
  console.error("✗ the best option is the longest too often");
}
if (errors) {
  console.error(`${errors} problem(s).`);
  process.exit(1);
}
console.log("All Gauntlet trials look good.");
