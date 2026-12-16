"use client";

import { useSyncExternalStore } from "react";

/**
 * Learner progress, kept in the browser until accounts exist (roadmap Phase 1).
 * Every completion is an event worth XP; ranks and badges are derived from them.
 */
export type ActivityKind = "module" | "deep-dive" | "war-room" | "decision" | "scenario";

export const XP: Record<ActivityKind, number> = {
  module: 150,
  "deep-dive": 60,
  "war-room": 250,
  decision: 100,
  scenario: 120,
};

export type Rank = { name: string; xp: number; blurb: string };

/** The career ladder from the gamified roadmap. */
export const RANKS: Rank[] = [
  { name: "Trainee", xp: 0, blurb: "You just joined GlobalMart's Salesforce team." },
  { name: "Junior Admin", xp: 300, blurb: "You can model data, secure it and automate it." },
  { name: "Developer", xp: 800, blurb: "You write Apex that survives governor limits." },
  { name: "Senior Developer", xp: 1400, blurb: "You build integrations that don't break on Black Friday." },
  { name: "Solution Architect", xp: 2100, blurb: "You decide what should be built, and why." },
  { name: "On-call Architect", xp: 2900, blurb: "You lead the war room when production is down." },
  { name: "Domain Architect", xp: 3800, blurb: "You design Sales, Service and Revenue Cloud end to end." },
  { name: "Principal Architect", xp: 4800, blurb: "You lead GlobalMart's whole Salesforce programme." },
];

/** "Architect" means reaching Solution Architect, the first architect rank. */
export const ARCHITECT_XP = RANKS[4].xp;

type State = { done: Record<string, { kind: ActivityKind; at: number }> };
const KEY = "sjp-progress-v1";
const EMPTY: State = { done: {} };

let cache: State | null = null;
const listeners = new Set<() => void>();

function read(): State {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? "") as State;
    if (!cache?.done) cache = { done: {} };
  } catch {
    cache = { done: {} };
  }
  return cache;
}

function write(s: State) {
  cache = s;
  localStorage.setItem(KEY, JSON.stringify(s));
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useProgress() {
  const state = useSyncExternalStore(subscribe, read, () => EMPTY);
  const xp = Object.values(state.done).reduce((sum, d) => sum + XP[d.kind], 0);
  const rankIndex = RANKS.reduce((idx, r, i) => (xp >= r.xp ? i : idx), 0);
  const rank = RANKS[rankIndex];
  const next = RANKS[rankIndex + 1] ?? null;
  const toNext = next ? (xp - rank.xp) / (next.xp - rank.xp) : 1;
  const count = (kind: ActivityKind) => Object.values(state.done).filter((d) => d.kind === kind).length;
  return {
    done: state.done,
    xp,
    rank,
    rankIndex,
    next,
    toNext,
    architectPct: Math.min(1, xp / ARCHITECT_XP),
    count,
    isDone: (id: string) => id in state.done,
  };
}

export function markDone(id: string, kind: ActivityKind) {
  const s = read();
  if (s.done[id]) return false;
  write({ done: { ...s.done, [id]: { kind, at: Date.now() } } });
  return true;
}

export function markUndone(id: string) {
  const s = read();
  if (!s.done[id]) return;
  const done = { ...s.done };
  delete done[id];
  write({ done });
}

export type Badge = { id: string; name: string; desc: string; earned: boolean };

export function badgesFor(p: ReturnType<typeof useProgress>): Badge[] {
  return [
    { id: "first-step", name: "First Day at GlobalMart", desc: "Complete your first module", earned: p.count("module") >= 1 },
    { id: "deep-diver", name: "Deep Diver", desc: "Finish 3 deep dives", earned: p.count("deep-dive") >= 3 },
    { id: "sev1", name: "Sev-1 Survivor", desc: "Clear a war room", earned: p.count("war-room") >= 1 },
    { id: "on-call", name: "On-call Hero", desc: "Clear every war room", earned: p.count("war-room") >= 4 },
    { id: "architect-mind", name: "Architect Mindset", desc: "Make 3 architect decisions", earned: p.count("decision") >= 3 },
    { id: "integrator", name: "Integration Plumber", desc: "Finish all scenario sets", earned: p.count("scenario") >= 3 },
  ];
}
