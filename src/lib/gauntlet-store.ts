import "server-only";
import { randomBytes, randomInt } from "node:crypto";
import { and, asc, desc, eq, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { GauntletStageResponse } from "@/db/schema";
import type { GauntletItem, GauntletStage, GauntletTrial } from "@/content/gauntlet/types";
import { gauntletTrials } from "@/content/gauntlet/catalog";
import { decisionOf, gradeItem, stageMax, stageOf, trialFor, trialMax } from "@/lib/gauntlet-bank";
import { gauntletAccess } from "@/lib/gauntlet-access";
import { GAUNTLET_COOLDOWN_DAYS, GAUNTLET_LEAGUE_XP, GAUNTLET_PASS_PCT, STAGE_GRACE_SECONDS } from "@/lib/gauntlet-rules";
import { XP } from "@/lib/gamification";
import { beginSession, finishSession, lockSession, markReviewed, recordEvents, sessionId, sessionState, sessionsFor, type IncomingEvent } from "@/lib/proctor-store";
import { MAX_STRIKES, type ProctorState } from "@/lib/proctor-rules";
import { awardLeagueXpSafely, revokeLeagueXp } from "@/lib/league-store";

const { gauntletAttempt, completion } = schema;
type AttemptRow = typeof gauntletAttempt.$inferSelect;
/** The pool or a transaction on it. */
type Db = ReturnType<typeof getDb> | Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

export class GauntletError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

const KIND = "gauntlet" as const;
const DAY_MS = 86_400_000;

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Shown order of an item's options. An order item never starts already solved. */
function orderFor(item: GauntletItem): number[] {
  const idx = item.options.map((_, i) => i);
  let o = shuffle(idx);
  while (item.kind === "order" && o.every((v, i) => v === i)) o = shuffle(idx);
  return o;
}

const trialOf = (a: AttemptRow) => {
  const t = trialFor(a.trial);
  if (!t) throw new GauntletError("This trial no longer exists.", 404);
  return t;
};

const currentStageId = (a: AttemptRow) => (a.status === "open" && a.path.length > a.responses.length ? a.path[a.path.length - 1] : null);

/* ---------- What the browser sees ---------- */

export type PublicItem = { id: string; kind: GauntletItem["kind"]; prompt: string; code?: GauntletItem["code"]; points: number; options: string[] };

export type PublicStage = {
  id: string;
  title: string;
  minutes: number;
  briefing: string;
  evidence?: GauntletStage["evidence"];
  /** What the previous decision led to. */
  consequence: string | null;
  /** 1-based position on this run. */
  number: number;
  deadline: string;
  items: PublicItem[];
};

export type GauntletResult = {
  passed: boolean;
  score: number;
  max: number;
  pct: number;
  passPct: number;
  late: boolean;
  /** A critical call was made (which one is never said). */
  fatal: boolean;
  terminated: boolean;
  voided: boolean;
  /** score and max are null on a fail. */
  stages: { title: string; score: number | null; max: number | null }[];
  /** Full debrief, only after a pass. */
  debrief: DebriefStage[] | null;
};

export type DebriefStage = {
  title: string;
  lesson: string;
  consequence: string | null;
  items: {
    prompt: string;
    kind: GauntletItem["kind"];
    /** Shown order; order items are listed in the right order, with rightPosition its 1-based place. */
    options: { label: string; explanation: string; correct: boolean; rightPosition: number | null; picked: boolean; pickedPosition: number | null }[];
    score: number;
    max: number;
  }[];
};

export type GauntletAttemptView = {
  id: string;
  trial: string;
  status: AttemptRow["status"];
  stages: number;
  serverNow: string;
  begun: boolean;
  /** The current stage, only while the proctored session is live. */
  stage: PublicStage | null;
  result: GauntletResult | null;
  proctor: (ProctorState & { review: "cleared" | "voided" | "excused" | null }) | null;
  candidate?: string;
};

/** The consequence text of the decision made in the stage before `index` on this run. */
function consequenceBefore(trial: GauntletTrial, a: AttemptRow, index: number): string | null {
  const prev = a.responses[index - 1];
  if (!prev) return null;
  const stage = stageOf(trial, prev.stageId);
  const d = stage && decisionOf(stage);
  const shown = d ? prev.picks[d.id] : undefined;
  if (!d || !shown || shown.length !== 1) return null;
  const orig = a.orders[d.id]?.[shown[0]];
  return orig === undefined ? null : (d.options[orig]?.consequence ?? null);
}

function publicStage(trial: GauntletTrial, a: AttemptRow): PublicStage | null {
  const id = currentStageId(a);
  const stage = id ? stageOf(trial, id) : undefined;
  if (!stage || !a.stageDeadline) return null;
  return {
    id: stage.id,
    title: stage.title,
    minutes: stage.minutes,
    briefing: stage.briefing,
    evidence: stage.evidence,
    consequence: consequenceBefore(trial, a, a.path.length - 1),
    number: a.path.length,
    deadline: a.stageDeadline.toISOString(),
    items: stage.items.map((item) => ({
      id: item.id,
      kind: item.kind,
      prompt: item.prompt,
      code: item.code,
      points: item.points,
      options: (a.orders[item.id] ?? item.options.map((_, i) => i)).map((i) => item.options[i].label),
    })),
  };
}

function debrief(trial: GauntletTrial, a: AttemptRow): DebriefStage[] {
  return a.responses.map((r, index) => {
    const stage = stageOf(trial, r.stageId);
    if (!stage) return { title: "Stage retired", lesson: "", consequence: null, items: [] };
    return {
      title: stage.title,
      lesson: stage.lesson,
      consequence: consequenceBefore(trial, a, index),
      items: stage.items.map((item) => {
        const order = a.orders[item.id] ?? item.options.map((_, i) => i);
        const picks = r.picks[item.id] ?? [];
        const origPicks = picks.map((p) => order[p]);
        return {
          prompt: item.prompt,
          kind: item.kind,
          score: r.late ? 0 : gradeItem(item, origPicks).score,
          max: item.kind === "single" ? Math.max(...item.options.map((o) => o.score ?? (o.correct ? item.points : 0))) : item.points,
          options: (item.kind === "order" ? [...order].sort((x, y) => x - y) : order).map((orig) => {
            const shown = order.indexOf(orig);
            const o = item.options[orig];
            const best = item.kind === "single" ? Math.max(...item.options.map((x) => x.score ?? (x.correct ? item.points : 0))) : 0;
            return {
              label: o.label,
              explanation: o.explanation,
              correct: item.kind === "order" ? false : item.kind === "single" ? (o.score ?? (o.correct ? item.points : 0)) === best : Boolean(o.correct),
              rightPosition: item.kind === "order" ? orig + 1 : null,
              picked: item.kind !== "order" && picks.includes(shown),
              pickedPosition: item.kind === "order" && picks.includes(shown) ? picks.indexOf(shown) + 1 : null,
            };
          }),
        };
      }),
    };
  });
}

function resultFor(trial: GauntletTrial, a: AttemptRow, proctor: { status: string; review: string | null } | undefined): GauntletResult | null {
  if (a.status === "open") return null;
  const passed = a.status === "passed";
  return {
    passed,
    score: a.score,
    max: a.maxScore,
    pct: a.maxScore ? Math.round((a.score / a.maxScore) * 100) : 0,
    passPct: GAUNTLET_PASS_PCT,
    late: a.late,
    fatal: a.fatal,
    terminated: proctor?.status === "terminated",
    voided: proctor?.review === "voided",
    // Per-stage scores would point a retake at the stage to change, so a fail shows only the stages reached.
    stages: a.responses.map((r) => ({ title: stageOf(trial, r.stageId)?.title ?? "Stage", score: passed ? r.score : null, max: passed ? r.max : null })),
    // Failed runs reveal nothing about which answers were right: the trials are small and retaken.
    debrief: passed ? debrief(trial, a) : null,
  };
}

/* ---------- Lifecycle ---------- */

const graceMs = STAGE_GRACE_SECONDS * 1000;
const stageExpired = (a: AttemptRow, now = Date.now()) => Boolean(a.begunAt && a.stageDeadline && now > a.stageDeadline.getTime() + graceMs);

/** Serves a stage: fixes its option orders and starts its clock. */
function serve(a: AttemptRow, stage: GauntletStage, now: Date) {
  const orders = { ...a.orders };
  for (const item of stage.items) orders[item.id] = orderFor(item);
  return {
    path: [...a.path, stage.id],
    orders,
    stageStartedAt: now,
    stageDeadline: new Date(now.getTime() + stage.minutes * 60_000),
  };
}

/** Closes an attempt as failed. Call under the session lock. */
async function fail(db: Db, a: AttemptRow, patch: Partial<typeof gauntletAttempt.$inferInsert> = {}, at = new Date()) {
  await db
    .update(gauntletAttempt)
    .set({ status: "failed", finishedAt: at, stageDeadline: null, ...patch })
    .where(and(eq(gauntletAttempt.id, a.id), eq(gauntletAttempt.status, "open")));
}

/** Fails begun attempts whose stage clock ran out with nothing submitted, so closing the tab can't stop the clock. */
async function expireStale(userId: string, db: Db = getDb()) {
  const open = await db
    .select()
    .from(gauntletAttempt)
    .where(and(eq(gauntletAttempt.userId, userId), eq(gauntletAttempt.status, "open"), isNotNull(gauntletAttempt.begunAt)));
  for (const a of open) {
    if (!stageExpired(a)) continue;
    await db.transaction(async (tx) => {
      await lockSession(tx, KIND, a.id);
      const [cur] = await tx.select().from(gauntletAttempt).where(eq(gauntletAttempt.id, a.id));
      if (!cur || cur.status !== "open" || !stageExpired(cur)) return;
      const at = new Date(cur.stageDeadline!.getTime() + graceMs);
      await fail(tx, cur, { late: true }, at);
      await finishSession(tx, KIND, cur.id, at);
    });
  }
}

/* ---------- Overview ---------- */

export type TrialStatus = {
  slug: string;
  attempts: number;
  cleared: boolean;
  clearedAt: string | null;
  bestPct: number | null;
  openAttemptId: string | null;
  nextAttemptAt: string | null;
  /** Everyone: members who finished at least one attempt, and members who cleared it. */
  challengers: number;
  clears: number;
};

export type GauntletOverview = {
  access: { allowed: boolean; reason: string | null; rank: string; requiredRank: string; needsPro: boolean };
  trials: TrialStatus[];
};

async function trialStats(db: Db) {
  const rows = await db
    .select({
      trial: gauntletAttempt.trial,
      challengers: sql<number>`count(distinct ${gauntletAttempt.userId})::int`,
      clears: sql<number>`count(distinct ${gauntletAttempt.userId}) filter (where ${gauntletAttempt.status} = 'passed')::int`,
    })
    .from(gauntletAttempt)
    .where(ne(gauntletAttempt.status, "open"))
    .groupBy(gauntletAttempt.trial);
  return new Map(rows.map((r) => [r.trial, r]));
}

type MyStatus = Omit<TrialStatus, "challengers" | "clears">;

/** The member's own state per trial. Pass a transaction to read under its locks. */
async function myStatuses(userId: string, db: Db): Promise<MyStatus[]> {
  await expireStale(userId, db);
  const rows = await db.select().from(gauntletAttempt).where(eq(gauntletAttempt.userId, userId)).orderBy(desc(gauntletAttempt.createdAt));
  const finishedIds = rows.filter((r) => r.status !== "open").map((r) => r.id);
  const proctor = await sessionsFor(db, KIND, finishedIds.slice(0, 200));
  return gauntletTrials.map((t) => {
    const mine = rows.filter((r) => r.trial === t.slug);
    const finished = mine.filter((r) => r.status !== "open");
    const pass = finished.find((r) => r.status === "passed");
    const last = finished[0];
    const excused = last && proctor.get(last.id)?.review === "excused";
    const until = last && !pass && !excused && last.finishedAt ? last.finishedAt.getTime() + GAUNTLET_COOLDOWN_DAYS * DAY_MS : 0;
    return {
      slug: t.slug,
      attempts: finished.length,
      cleared: Boolean(pass),
      clearedAt: pass?.finishedAt?.toISOString() ?? null,
      bestPct: finished.length ? Math.max(...finished.map((r) => (r.maxScore ? Math.round((r.score / r.maxScore) * 100) : 0))) : null,
      openAttemptId: mine.find((r) => r.status === "open")?.id ?? null,
      nextAttemptAt: until > Date.now() ? new Date(until).toISOString() : null,
    };
  });
}

export async function gauntletOverview(userId: string): Promise<GauntletOverview> {
  const db = getDb();
  const mine = await myStatuses(userId, db);
  const [access, stats] = await Promise.all([gauntletAccess(userId), trialStats(db)]);
  return {
    access: { allowed: access.allowed, reason: access.reason, rank: access.rank, requiredRank: access.requiredRank, needsPro: access.needsPro },
    trials: mine.map((m) => ({ ...m, challengers: stats.get(m.slug)?.challengers ?? 0, clears: stats.get(m.slug)?.clears ?? 0 })),
  };
}

/** Starts an attempt at a trial, or returns the one already open. Nothing is shown until the proctored session begins. */
export async function startTrial(userId: string, slug: string): Promise<string> {
  const trial = trialFor(slug);
  if (!trial || !gauntletTrials.some((t) => t.slug === slug)) throw new GauntletError("No such trial.", 404);
  const access = await gauntletAccess(userId);
  if (!access.allowed) throw new GauntletError(access.reason ?? "The Gauntlet isn't open to you yet.", 403);
  return getDb().transaction(async (tx) => {
    // One start at a time per member and trial, so parallel requests can't open two attempts.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`gauntlet:${userId}:${slug}`}))`);
    // Read through tx: the pool is small, and a second connection here could deadlock it under load.
    const status = (await myStatuses(userId, tx)).find((t) => t.slug === slug)!;
    if (status.openAttemptId) return status.openAttemptId;
    if (status.cleared) throw new GauntletError("You've already cleared this trial.", 409);
    if (status.nextAttemptAt) throw new GauntletError(`This trial reopens for you on ${new Date(status.nextAttemptAt).toUTCString()}.`, 429);
    const id = randomBytes(12).toString("base64url");
    await tx.insert(gauntletAttempt).values({ id, userId, trial: slug, maxScore: trialMax(trial) });
    return id;
  });
}

async function loadOwn(db: Db, userId: string, id: string) {
  const [a] = await db
    .select()
    .from(gauntletAttempt)
    .where(and(eq(gauntletAttempt.id, id), eq(gauntletAttempt.userId, userId)));
  if (!a) throw new GauntletError("Attempt not found.", 404);
  return a;
}

/** An attempt as its owner sees it. The current stage only comes with `withStage`, set by begin and stage submits. */
export async function viewGauntletAttempt(userId: string, id: string, withStage = false): Promise<GauntletAttemptView> {
  const db = getDb();
  await expireStale(userId, db);
  const a = await loadOwn(db, userId, id);
  const trial = trialOf(a);
  const s = (await sessionsFor(db, KIND, [a.id])).get(a.id);
  return {
    id: a.id,
    trial: a.trial,
    status: a.status,
    stages: gauntletTrials.find((t) => t.slug === a.trial)?.stages ?? 4,
    serverNow: new Date().toISOString(),
    begun: Boolean(a.begunAt),
    stage: withStage && a.status === "open" && s?.status === "active" ? publicStage(trial, a) : null,
    result: resultFor(trial, a, s),
    proctor: s ? { status: s.status, strikes: s.strikes, maxStrikes: MAX_STRIKES, endReason: s.endReason, review: s.review } : null,
  };
}

/**
 * Starts or resumes the proctored session and returns the current stage. The first stage's clock
 * starts here. Resuming (reload, second tab) is a strike and can end the attempt; the stage clock keeps running.
 */
export async function beginGauntlet(userId: string, id: string, detail: unknown): Promise<GauntletAttemptView> {
  const db = getDb();
  await expireStale(userId, db);
  await loadOwn(db, userId, id);
  await db.transaction(async (tx) => {
    await lockSession(tx, KIND, id);
    const [a] = await tx.select().from(gauntletAttempt).where(eq(gauntletAttempt.id, id));
    if (a.status !== "open" || stageExpired(a)) return;
    const trial = trialOf(a);
    const r = await beginSession(tx, KIND, id, userId, detail);
    if (r.terminated) {
      await fail(tx, a);
      return;
    }
    if (!r.resumed) {
      const start = stageOf(trial, trial.start)!;
      const now = new Date();
      await tx
        .update(gauntletAttempt)
        .set({ begunAt: now, ...serve(a, start, now) })
        .where(and(eq(gauntletAttempt.id, id), isNull(gauntletAttempt.begunAt)));
    }
  });
  const view = await viewGauntletAttempt(userId, id, true);
  const [u] = await db.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, userId));
  return { ...view, candidate: u?.name ?? "" };
}

/** Normalises the browser's answers for one item into shown indexes. */
function cleanPicks(item: GauntletItem, raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const n = item.options.length;
  const picks = raw.filter((v): v is number => Number.isInteger(v) && v >= 0 && v < n);
  return [...new Set(picks)].slice(0, n);
}

/**
 * Grades the current stage and moves on: to the stage its decision chose, to the next stage, or
 * to the final grade. Submitting a stage that was already graded is a no-op (double clicks, retries).
 */
export async function submitStage(userId: string, id: string, stageId: unknown, answers: unknown): Promise<GauntletAttemptView> {
  const db = getDb();
  await loadOwn(db, userId, id);
  let passedSlug: string | null = null;
  await db.transaction(async (tx) => {
    await lockSession(tx, KIND, id);
    const [a] = await tx.select().from(gauntletAttempt).where(eq(gauntletAttempt.id, id));
    if (a.status !== "open") return;
    if (!a.begunAt) throw new GauntletError("Start the proctored session first.", 409);
    const current = currentStageId(a);
    if (!current || stageId !== current) return; // a stale or repeated submit
    const trial = trialOf(a);
    const stage = stageOf(trial, current);
    if (!stage) throw new GauntletError("This stage no longer exists.", 410);
    const state = await sessionState(tx, KIND, id);
    if (state?.status !== "active") return;

    const now = new Date();
    const late = stageExpired(a, now.getTime());
    const given = answers && typeof answers === "object" && !Array.isArray(answers) ? (answers as Record<string, unknown>) : {};
    const picks: Record<string, number[]> = {};
    let score = 0;
    let fatal = false;
    let chosenNext: string | undefined;
    for (const item of stage.items) {
      const shown = cleanPicks(item, given[item.id]);
      picks[item.id] = shown;
      const order = a.orders[item.id];
      const g = gradeItem(item, order ? shown.map((p) => order[p]) : []);
      score += g.score;
      fatal ||= g.fatal;
      if (g.decision !== null && item.options[g.decision].next) chosenNext = item.options[g.decision].next;
    }
    if (late) score = 0;
    const response: GauntletStageResponse = { stageId: stage.id, picks, score, max: stageMax(stage), late, submittedAt: now.toISOString() };
    // No decision made (skipped or timed out): the run goes down the first non-optimal branch, as an unmade call would.
    const d = decisionOf(stage);
    const fallback = d ? (d.options.find((o) => (o.score ?? 0) < d.points && o.next)?.next ?? d.options.find((o) => o.next)?.next) : undefined;
    const nextId = chosenNext ?? fallback ?? stage.next;
    const total = a.score + score;
    const patch = { responses: [...a.responses, response], score: total, fatal: a.fatal || fatal };

    const next = nextId ? stageOf(trial, nextId) : undefined;
    if (late) {
      await fail(tx, a, { ...patch, late: true }, now);
      await finishSession(tx, KIND, id, now);
      return;
    }
    if (next) {
      await tx.update(gauntletAttempt).set({ ...patch, ...serve(a, next, now) }).where(eq(gauntletAttempt.id, id));
      return;
    }
    const passed = !patch.fatal && total * 100 >= GAUNTLET_PASS_PCT * a.maxScore;
    await tx
      .update(gauntletAttempt)
      .set({ ...patch, status: passed ? "passed" : "failed", finishedAt: now, stageDeadline: null })
      .where(eq(gauntletAttempt.id, id));
    if (passed) {
      await tx
        .insert(completion)
        .values({ userId, activityId: `gauntlet:${a.trial}`, kind: "gauntlet", xp: XP.gauntlet })
        .onConflictDoNothing();
      passedSlug = a.trial;
    }
    await finishSession(tx, KIND, id, now);
  });
  // Outside the lock: league XP takes its own per-member lock and never blocks the grade.
  if (passedSlug) await awardLeagueXpSafely(userId, `gauntlet:${passedSlug}`, GAUNTLET_LEAGUE_XP);
  return viewGauntletAttempt(userId, id, true);
}

/** Browser events for an open attempt. A strike past the limit ends it as a fail. */
export async function gauntletProctorEvents(userId: string, id: string, events: IncomingEvent[]): Promise<ProctorState & { ended: boolean }> {
  const db = getDb();
  await expireStale(userId, db);
  await loadOwn(db, userId, id);
  return db.transaction(async (tx) => {
    await lockSession(tx, KIND, id);
    const [a] = await tx.select().from(gauntletAttempt).where(eq(gauntletAttempt.id, id));
    if (a.status !== "open") {
      const state = await sessionState(tx, KIND, id);
      if (!state) throw new GauntletError("This attempt has no proctored session.", 409);
      return { ...state, ended: true };
    }
    const r = await recordEvents(tx, KIND, id, userId, events);
    if (!r) throw new GauntletError("This attempt has no proctored session.", 409);
    if (r.terminated) await fail(tx, a);
    return { ...r.state, ended: r.terminated || r.state.status !== "active" };
  });
}

/* ---------- Hall of Fame ---------- */

export type HallEntry = { trial: string; name: string; image: string | null; clearedAt: string; minutes: number; pct: number };

export type HallOfFame = {
  entries: HallEntry[];
  /** Members who cleared every trial, first to finish first. */
  legends: { name: string; image: string | null; at: string }[];
  stats: Record<string, { challengers: number; clears: number }>;
};

export async function hallOfFame(): Promise<HallOfFame> {
  const db = getDb();
  const rows = await db
    .select({
      trial: gauntletAttempt.trial,
      userId: gauntletAttempt.userId,
      name: schema.user.name,
      image: schema.user.image,
      begunAt: gauntletAttempt.begunAt,
      finishedAt: gauntletAttempt.finishedAt,
      score: gauntletAttempt.score,
      maxScore: gauntletAttempt.maxScore,
    })
    .from(gauntletAttempt)
    .innerJoin(schema.user, eq(schema.user.id, gauntletAttempt.userId))
    .where(eq(gauntletAttempt.status, "passed"))
    .orderBy(asc(gauntletAttempt.finishedAt))
    .limit(2000);
  const known = new Set(gauntletTrials.map((t) => t.slug));
  const clears = rows.filter((r) => known.has(r.trial) && r.finishedAt);
  const byUser = new Map<string, { name: string; image: string | null; trials: Set<string>; last: Date }>();
  for (const r of clears) {
    const u = byUser.get(r.userId) ?? { name: r.name, image: r.image, trials: new Set<string>(), last: r.finishedAt! };
    u.trials.add(r.trial);
    if (r.finishedAt! > u.last) u.last = r.finishedAt!;
    byUser.set(r.userId, u);
  }
  const stats = await trialStats(db);
  return {
    entries: clears.map((r) => ({
      trial: r.trial,
      name: r.name,
      image: r.image,
      clearedAt: r.finishedAt!.toISOString(),
      minutes: r.begunAt ? Math.max(1, Math.round((r.finishedAt!.getTime() - r.begunAt.getTime()) / 60_000)) : 0,
      pct: r.maxScore ? Math.round((r.score / r.maxScore) * 100) : 0,
    })),
    legends: [...byUser.values()]
      .filter((u) => u.trials.size === known.size)
      .sort((x, y) => x.last.getTime() - y.last.getTime())
      .map((u) => ({ name: u.name, image: u.image, at: u.last.toISOString() })),
    stats: Object.fromEntries(gauntletTrials.map((t) => [t.slug, { challengers: stats.get(t.slug)?.challengers ?? 0, clears: stats.get(t.slug)?.clears ?? 0 }])),
  };
}

/* ---------- Admin review ---------- */

/**
 * An admin's decision on a flagged or ended Gauntlet session.
 * cleared: the result stands. voided: a clear is withdrawn (badge, XP, league XP and Hall of Fame entry).
 * excused: an ended attempt skips the cooldown.
 */
export async function reviewGauntletSession(adminId: string, proctorId: string, decision: unknown, note: unknown) {
  if (decision !== "cleared" && decision !== "voided" && decision !== "excused") throw new GauntletError("Pick cleared, voided or excused.");
  const refId = proctorId.startsWith(`${KIND}:`) ? proctorId.slice(KIND.length + 1) : "";
  await getDb().transaction(async (tx) => {
    const [a] = await tx.select().from(gauntletAttempt).where(eq(gauntletAttempt.id, refId));
    if (!a || sessionId(KIND, a.id) !== proctorId) throw new GauntletError("Session not found.", 404);
    await lockSession(tx, KIND, a.id);
    const current = (await sessionsFor(tx, KIND, [a.id])).get(a.id);
    if (!current) throw new GauntletError("Session not found.", 404);
    if (current.status === "active") throw new GauntletError("This attempt is still in progress.", 409);
    if (current.review === "voided") throw new GauntletError("A voided result is final.", 409);
    if (decision === "excused" && current.status !== "terminated") throw new GauntletError("Only an ended attempt can be excused.");
    if (decision === "voided" && a.status !== "passed") throw new GauntletError("Only a clear can be voided.");
    await markReviewed(tx, proctorId, decision, adminId, typeof note === "string" ? note : "");
    if (decision !== "voided") return;
    // The cooldown runs from the void, not from the original clear, so a voided cheat can't retry at once.
    await tx.update(gauntletAttempt).set({ status: "failed", finishedAt: new Date() }).where(eq(gauntletAttempt.id, a.id));
    await tx.delete(completion).where(and(eq(completion.userId, a.userId), eq(completion.activityId, `gauntlet:${a.trial}`)));
    await revokeLeagueXp(tx, a.userId, `gauntlet:${a.trial}`);
  });
}
