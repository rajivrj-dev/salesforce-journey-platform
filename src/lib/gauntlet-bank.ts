import "server-only";
import type { GauntletItem, GauntletStage, GauntletTrial } from "@/content/gauntlet/types";
import blackFriday from "@/content/gauntlet/trials/black-friday-meltdown";
import fiftyMillion from "@/content/gauntlet/trials/fifty-million-rows";
import merger from "@/content/gauntlet/trials/the-merger";
import breach from "@/content/gauntlet/trials/breach-at-midnight";
import rogueAgent from "@/content/gauntlet/trials/rogue-agent";

/**
 * Trial content, with answers. Server only: never import this from a client component or send
 * an item's options with their flags to the browser. scripts/check-gauntlet.ts validates it.
 */
export const trials: GauntletTrial[] = [blackFriday, fiftyMillion, merger, breach, rogueAgent];

const bySlug = new Map(trials.map((t) => [t.slug, t]));
export const trialFor = (slug: string) => bySlug.get(slug);

export const stageOf = (trial: GauntletTrial, id: string) => trial.stages.find((s) => s.id === id);

/** Best possible score of one item. */
export function itemMax(item: GauntletItem) {
  if (item.kind !== "single") return item.points;
  return Math.max(...item.options.map((o) => o.score ?? (o.correct ? item.points : 0)));
}

export const stageMax = (stage: GauntletStage) => stage.items.reduce((s, i) => s + itemMax(i), 0);

/** The decision item of a stage: a single-choice item whose options pick the next stage. */
export const decisionOf = (stage: GauntletStage) => stage.items.find((i) => i.kind === "single" && i.options.some((o) => o.next));

/** Every path through a trial, as lists of stage ids. */
export function paths(trial: GauntletTrial): string[][] {
  const out: string[][] = [];
  const walk = (id: string, path: string[]) => {
    const stage = stageOf(trial, id);
    if (!stage || path.includes(id) || path.length > 20) return;
    const here = [...path, id];
    const d = decisionOf(stage);
    const nexts = d ? [...new Set(d.options.map((o) => o.next ?? stage.next).filter(Boolean) as string[])] : stage.next ? [stage.next] : [];
    if (!nexts.length) out.push(here);
    for (const n of nexts) walk(n, here);
  };
  walk(trial.start, []);
  return out;
}

/** The score a perfect run gets: the best over all paths. The pass mark is a share of this. */
export function trialMax(trial: GauntletTrial) {
  return Math.max(...paths(trial).map((p) => p.reduce((s, id) => s + stageMax(stageOf(trial, id)!), 0)));
}

export type ItemGrade = { score: number; fatal: boolean; /** Option index (original order) chosen on a decision, if any. */ decision: number | null };

/**
 * Grades one item. picks are ORIGINAL option indexes: single = [i], multi = any set, order = a full permutation.
 * Anything malformed scores 0.
 */
export function gradeItem(item: GauntletItem, picks: number[]): ItemGrade {
  const n = item.options.length;
  const valid = picks.every((p) => Number.isInteger(p) && p >= 0 && p < n) && new Set(picks).size === picks.length;
  if (!valid) return { score: 0, fatal: false, decision: null };
  if (item.kind === "single") {
    if (picks.length !== 1) return { score: 0, fatal: false, decision: null };
    const o = item.options[picks[0]];
    return { score: o.score ?? (o.correct ? item.points : 0), fatal: Boolean(o.fatal), decision: picks[0] };
  }
  if (item.kind === "multi") {
    const right = item.options.flatMap((o, i) => (o.correct ? [i] : []));
    const exact = picks.length === right.length && right.every((i) => picks.includes(i));
    const fatal = picks.some((i) => item.options[i].fatal);
    return { score: exact ? item.points : 0, fatal, decision: null };
  }
  // order: the listed order is the right one.
  const exact = picks.length === n && picks.every((p, i) => p === i);
  return { score: exact ? item.points : 0, fatal: false, decision: null };
}
