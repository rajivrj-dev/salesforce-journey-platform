/**
 * Single source of truth for XP, ranks and badges.
 * Client-safe (no server imports). Shared by the server XP ledger, the
 * useProgress() hook and the leaderboard, and by the redesign's UI.
 */
import { levels } from "@/content/registry";
import type { Catalog } from "@/lib/catalog-data";
import { examLevels } from "@/lib/exam-rules";
import { isDayKey } from "@/lib/day";
import { gauntletTrials, ultimateBadge } from "@/content/gauntlet/catalog";

export type ActivityKind = "module" | "deep-dive" | "war-room" | "decision" | "scenario" | "lab" | "exam" | "daily" | "gauntlet";

/** Activity ids look like "module:crm-basics" or "war-room:customers-charged-twice". */
export type ActivityId = `${ActivityKind}:${string}`;

export const XP: Record<ActivityKind, number> = {
  module: 150,
  "deep-dive": 60,
  "war-room": 250,
  decision: 100,
  scenario: 120,
  /** Submitting a Scenario Lab. Only the server can award this (see src/lib/lab-store.ts). */
  lab: 100,
  /** Passing a level exam. Only the server can award this (see src/lib/exam-store.ts). */
  exam: 400,
  /** Finishing a day's challenge ("daily:YYYY-MM-DD"). Only the server can award this (see src/lib/daily-store.ts). */
  daily: 50,
  /** Clearing a Gauntlet trial ("gauntlet:<trial>"). Only the server can award this (see src/lib/gauntlet-store.ts). */
  gauntlet: 1000,
};

export const kindLabel: Record<ActivityKind, string> = {
  module: "Module",
  "deep-dive": "Deep dive",
  "war-room": "War room",
  decision: "Decision",
  scenario: "Scenario set",
  lab: "Scenario lab",
  exam: "Level exam",
  daily: "Daily challenge",
  gauntlet: "Gauntlet trial",
};

export type Rank = { name: string; minXp: number; /** Same as minXp. */ xp: number; level: string; blurb: string };

/** Career ladder, one rank per level of the journey. */
export const ranks: Rank[] = (
  [
    ["Trainee", 0, "fundamentals", "You just joined GlobalMart's Salesforce team."],
    ["Junior Admin", 300, "admin", "You can model data, secure it and automate it."],
    ["Developer", 800, "platform-developer-1", "You write Apex that survives governor limits."],
    ["Senior Developer", 1400, "platform-developer-2", "You build integrations that don't break on Black Friday."],
    ["Solution Architect", 2100, "architect-thinking", "You decide what should be built, and why."],
    ["On-call Architect", 2900, "war-rooms", "You lead the war room when production is down."],
    ["Domain Architect", 3800, "domain-architectures", "You design Sales, Service and Revenue Cloud end to end."],
    ["Principal Architect", 4800, "mock-project", "You lead GlobalMart's whole Salesforce programme."],
  ] as const
).map(([name, minXp, level, blurb]) => ({ name, minXp, xp: minXp, level, blurb }));

export const ARCHITECT_XP = 2100;

/**
 * Promotions are earned by XP *and* exams: holding rank i (i >= 1) needs a pass
 * in the exam of level i - 1, when that level has an exam. Pass the learner's
 * completed ids to apply the exam gate; without them only XP counts.
 */
export function rankFor(xp: number, done?: Set<string>) {
  let rankIndex = 0;
  /** Number of the level whose exam is holding back a promotion the learner has the XP for. */
  let examGate: number | null = null;
  for (let i = 0; i < ranks.length; i++) {
    if (xp < ranks[i].minXp) break;
    if (done && i > 0) {
      const prev = levels[i - 1];
      if (prev && examLevels().includes(prev.slug) && !done.has(`exam:${prev.slug}`)) {
        examGate = prev.number;
        break;
      }
    }
    rankIndex = i;
  }
  const rank = ranks[rankIndex];
  const next = ranks[rankIndex + 1] ?? null;
  // Clamped: with an exam gate, XP can run past the next rank's threshold.
  const toNext = next ? Math.min(1, (xp - rank.minXp) / (next.minXp - rank.minXp)) : 1;
  return { rank, rankIndex, next, toNext, examGate, architectPct: Math.min(1, xp / ARCHITECT_XP) };
}

/** "250 XP to Developer", or which exam stands between the learner and their next rank. */
export function nextRankHint({ xp, next, examGate }: Pick<ReturnType<typeof rankFor>, "next" | "examGate"> & { xp: number }) {
  if (!next) return "Top rank reached";
  if (examGate !== null) return `Pass the Level ${examGate} exam to become ${next.name}`;
  return `${next.minXp - xp} XP to ${next.name}`;
}

/** Kinds only the server may record (graded or submitted server-side), never claimed from the browser. */
export const serverAwardedKinds: ActivityKind[] = ["exam", "lab", "daily", "gauntlet"];

export const isServerAwarded = (id: string) => serverAwardedKinds.some((k) => id.startsWith(`${k}:`));

export function parseActivity(id: string): { kind: ActivityKind; slug: string } | null {
  const i = id.indexOf(":");
  if (i < 1) return null;
  const kind = id.slice(0, i) as ActivityKind;
  const slug = id.slice(i + 1);
  if (!(kind in XP) || !/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  return { kind, slug };
}

type Slugged = { slug: string; level?: string };

/** Every activity that is listed on the site, by kind. */
export function activities(cat: Catalog): Record<ActivityKind, Slugged[]> {
  return {
    module: cat.modules,
    "deep-dive": cat.deepDives,
    "war-room": cat.warRooms,
    decision: cat.decisions,
    scenario: cat.scenarioSets,
    lab: cat.labs,
    exam: examLevels().map((slug) => ({ slug, level: slug })),
    // One per UTC day; recognised by isKnownActivity, not listed.
    daily: [],
    gauntlet: gauntletTrials.map((t) => ({ slug: t.slug })),
  };
}

/**
 * True when the id names real content (so XP can't be farmed with made-up ids). Retired pages still
 * count, so completions earned before an admin retired a page keep their XP.
 */
export function isKnownActivity(id: string, cat: Catalog) {
  const p = parseActivity(id);
  if (p?.kind === "daily") return isDayKey(p.slug);
  return Boolean(p && (activities(cat)[p.kind].some((a) => a.slug === p.slug) || cat.retired.includes(id)));
}

export const xpFor = (id: string) => {
  const p = parseActivity(id);
  return p ? XP[p.kind] : 0;
};

export const totalXp = (ids: Iterable<string>) => {
  let sum = 0;
  for (const id of ids) sum += xpFor(id);
  return sum;
};

/* ---------- Badges ---------- */

/** ultimate = Gauntlet badges, the rarest on the site. */
export type BadgeTone = "blue" | "gold" | "ultimate";

export type Badge = {
  id: string;
  name: string;
  description: string;
  icon: string;
  tone: BadgeTone;
  /** Level badges carry the level number; achievement badges don't. */
  level?: number;
  /** Returns progress 0..1; 1 means earned. null means not earnable yet (no content). */
  progress: (done: Set<string>, cat: Catalog) => number | null;
};

const count = (done: Set<string>, kind: ActivityKind) => {
  let n = 0;
  for (const id of done) if (id.startsWith(`${kind}:`)) n++;
  return n;
};

const allOf = (done: Set<string>, ids: string[]) =>
  ids.length === 0 ? null : ids.filter((id) => done.has(id)).length / ids.length;

const levelBadgeMeta: Record<string, { name: string; icon: string }> = {
  fundamentals: { name: "Foundations", icon: "🧭" },
  admin: { name: "Admin Ace", icon: "⚙️" },
  "platform-developer-1": { name: "Apex Apprentice", icon: "💻" },
  "platform-developer-2": { name: "Integration Engineer", icon: "🔌" },
  "architect-thinking": { name: "Architect's Eye", icon: "🏛️" },
  "war-rooms": { name: "Incident Commander", icon: "🚨" },
  "domain-architectures": { name: "Domain Expert", icon: "🌐" },
  "mock-project": { name: "GlobalMart Principal", icon: "🏆" },
};

/** One badge per level: finish every module and deep dive in that level, and pass its exam when it has one. */
export const levelBadges: Badge[] = levels.map((l) => {
  const meta = levelBadgeMeta[l.slug] ?? { name: l.title, icon: "⭐" };
  return {
    id: `level:${l.slug}`,
    name: meta.name,
    description: examLevels().includes(l.slug)
      ? `Finish every module in Level ${l.number}: ${l.title}, and pass its exam.`
      : `Finish every module in Level ${l.number}: ${l.title}.`,
    icon: meta.icon,
    tone: "blue",
    level: l.number,
    progress: (done, cat) =>
      allOf(done, [
        ...cat.modules.filter((m) => m.level === l.slug).map((m) => `module:${m.slug}`),
        ...cat.deepDives
          .filter((d) => d.level === l.slug)
          .map((d) => `deep-dive:${d.slug}`),
        ...(examLevels().includes(l.slug) ? [`exam:${l.slug}`] : []),
      ]),
  };
});

export const achievementBadges: Badge[] = [
  {
    id: "first-day",
    name: "First Day at GlobalMart",
    description: "Finish your first module.",
    icon: "👋",
    tone: "blue",
    progress: (d) => Math.min(1, count(d, "module")),
  },
  {
    id: "deep-diver",
    name: "Deep Diver",
    description: "Finish 3 deep dives.",
    icon: "🤿",
    tone: "blue",
    progress: (d, cat) => (cat.deepDives.length ? Math.min(1, count(d, "deep-dive") / 3) : null),
  },
  {
    id: "sev1-survivor",
    name: "Sev-1 Survivor",
    description: "Solve your first war room.",
    icon: "🔥",
    tone: "gold",
    progress: (d) => Math.min(1, count(d, "war-room")),
  },
  {
    id: "on-call-hero",
    name: "On-call Hero",
    description: "Solve every war room.",
    icon: "🦸",
    tone: "gold",
    progress: (d, cat) => allOf(d, cat.warRooms.map((w) => `war-room:${w.slug}`)),
  },
  {
    id: "architect-mindset",
    name: "Architect Mindset",
    description: "Make 3 architecture decisions.",
    icon: "🧠",
    tone: "blue",
    progress: (d) => Math.min(1, count(d, "decision") / 3),
  },
  {
    id: "integration-plumber",
    name: "Integration Plumber",
    description: "Finish every scenario set.",
    icon: "🔧",
    tone: "blue",
    progress: (d, cat) => allOf(d, cat.scenarioSets.map((s) => `scenario:${s.slug}`)),
  },
];

achievementBadges.push(
  {
    id: "flaw-finder",
    name: "Flaw Finder",
    description: "Submit 5 Scenario Labs.",
    icon: "🔍",
    tone: "gold",
    progress: (d, cat) => (cat.labs.length ? Math.min(1, count(d, "lab") / 5) : null),
  },
  {
    id: "first-pass",
    name: "Exam Ready",
    description: "Pass your first level exam.",
    icon: "📝",
    tone: "gold",
    progress: (d) => Math.min(1, count(d, "exam")),
  },
  {
    id: "flawless",
    name: "Flawless",
    description: "Pass every available level exam.",
    icon: "💯",
    tone: "gold",
    progress: (d) => allOf(d, examLevels().map((l) => `exam:${l}`)),
  },
  {
    id: "daily-habit",
    name: "Daily Habit",
    description: "Finish 7 daily challenges.",
    icon: "📅",
    tone: "blue",
    progress: (d) => Math.min(1, count(d, "daily") / 7),
  },
  {
    id: "iron-routine",
    name: "Iron Routine",
    description: "Finish 30 daily challenges.",
    icon: "🛡️",
    tone: "gold",
    progress: (d) => Math.min(1, count(d, "daily") / 30),
  },
);

/** One rare badge per Gauntlet trial, plus the ultimate badge for clearing them all. */
export const gauntletBadges: Badge[] = [
  ...gauntletTrials.map(
    (t): Badge => ({
      id: `gauntlet:${t.slug}`,
      name: t.badge.name,
      description: `Clear the ${t.title} trial in the Gauntlet.`,
      icon: t.badge.icon,
      tone: "ultimate",
      progress: (d) => (d.has(`gauntlet:${t.slug}`) ? 1 : 0),
    }),
  ),
  {
    id: ultimateBadge.id,
    name: ultimateBadge.name,
    description: "Clear every Gauntlet trial. The rarest badge on the site.",
    icon: ultimateBadge.icon,
    tone: "ultimate",
    progress: (d) => allOf(d, gauntletTrials.map((t) => `gauntlet:${t.slug}`)),
  },
];

export const allBadges = [...levelBadges, ...achievementBadges, ...gauntletBadges];

export const earnedBadges = (done: Set<string>, cat: Catalog) => allBadges.filter((b) => b.progress(done, cat) === 1);
