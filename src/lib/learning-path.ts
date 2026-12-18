/**
 * The guided course path: every module in order, each followed by its deep dives,
 * and each level closed by its exam (when it has one). Client-safe.
 * Drives "Up next" after a completion and the "Continue where you left off" card.
 */
import { levels } from "@/content/registry";
import type { Catalog } from "@/lib/catalog-data";
import { examLevels } from "@/lib/exam-rules";

export type PathStep = {
  /** Activity id, e.g. "module:crm-basics", "deep-dive:sandbox-strategy" or "exam:admin". */
  id: string;
  kind: "module" | "deep-dive" | "exam";
  title: string;
  href: string;
  levelNumber: number;
  levelTitle: string;
  /** Minutes for deep dives, when known. */
  minutes?: number;
};

function buildPath(cat: Catalog): PathStep[] {
  const exams = examLevels();
  const steps: PathStep[] = [];
  for (const l of [...levels].sort((a, b) => a.number - b.number)) {
    if (l.status !== "available") continue;
    const base = { levelNumber: l.number, levelTitle: l.title };
    for (const m of cat.modules.filter((x) => x.level === l.slug).sort((a, b) => a.number - b.number)) {
      steps.push({ ...base, id: `module:${m.slug}`, kind: "module", title: m.title, href: `/path/${m.level}/${m.slug}` });
      for (const d of cat.deepDives.filter((x) => x.module === m.slug)) {
        steps.push({ ...base, id: `deep-dive:${d.slug}`, kind: "deep-dive", title: d.title, href: `/deep-dive/${d.slug}`, minutes: d.minutes });
      }
    }
    if (exams.includes(l.slug)) {
      steps.push({ ...base, id: `exam:${l.slug}`, kind: "exam", title: `Level ${l.number} exam: ${l.title}`, href: "/exams" });
    }
  }
  return steps;
}

export type LearningPath = ReturnType<typeof makePath>;

function makePath(cat: Catalog) {
  const pathSteps = buildPath(cat);
  const indexById = new Map(pathSteps.map((s, i) => [s.id, i]));
  return {
    steps: pathSteps,

    isPathStep: (id: string) => indexById.has(id),

    /**
     * The next step the learner hasn't done: the first one after `fromId`, else the
     * first one left anywhere in the path. null when the whole path is done.
     */
    nextStep(done: ReadonlySet<string>, fromId?: string): PathStep | null {
      const start = fromId !== undefined ? (indexById.get(fromId) ?? -1) + 1 : 0;
      for (let i = start; i < pathSteps.length; i++) if (!done.has(pathSteps[i].id)) return pathSteps[i];
      for (let i = 0; i < start && i < pathSteps.length; i++) if (!done.has(pathSteps[i].id)) return pathSteps[i];
      return null;
    },

    /** Up to `n` unfinished steps after `step`, for an "Up next" preview. */
    upcoming(done: ReadonlySet<string>, step: PathStep, n: number): PathStep[] {
      const out: PathStep[] = [];
      for (let i = (indexById.get(step.id) ?? 0) + 1; i < pathSteps.length && out.length < n; i++) {
        if (!done.has(pathSteps[i].id)) out.push(pathSteps[i]);
      }
      return out;
    },

    /** How much of the path is done, and how much of the level `step` belongs to. */
    pathProgress(done: ReadonlySet<string>, step?: PathStep | null) {
      const finished = pathSteps.filter((s) => done.has(s.id)).length;
      const inLevel = step ? pathSteps.filter((s) => s.levelNumber === step.levelNumber) : [];
      return {
        finished,
        total: pathSteps.length,
        pct: pathSteps.length ? finished / pathSteps.length : 0,
        levelFinished: inLevel.filter((s) => done.has(s.id)).length,
        levelTotal: inLevel.length,
      };
    },
  };
}

const memo = new WeakMap<Catalog, LearningPath>();

/** The path for a catalog (built once per catalog object). */
export function learningPath(cat: Catalog): LearningPath {
  let p = memo.get(cat);
  if (!p) memo.set(cat, (p = makePath(cat)));
  return p;
}
