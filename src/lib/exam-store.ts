import "server-only";
import { randomBytes, randomInt } from "node:crypto";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { AttemptQuestion } from "@/db/schema";
import { examBank } from "@/lib/exam-bank";
import { examRules, SUBMIT_GRACE_SECONDS } from "@/lib/exam-rules";
import { XP } from "@/lib/gamification";
import { beginSession, finishSession, lockSession, markReviewed, recordEvents, sessionId, sessionState, sessionsFor, type IncomingEvent } from "@/lib/proctor-store";
import { MAX_STRIKES, TERMINATED_COOLDOWN_HOURS, type ProctorState } from "@/lib/proctor-rules";
import { LEAGUE_XP } from "@/lib/engagement-rules";
import { isProLevel } from "@/lib/billing-rules";
import { hasPro } from "@/lib/billing-store";
import { awardLeagueXpSafely, revokeLeagueXp } from "@/lib/league-store";
import type { Question } from "@/content/question-bank/types";

const { examAttempt, completion } = schema;

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Random draw that spreads questions across topics instead of clustering on one. */
function draw(pool: Question[], n: number): Question[] {
  const groups = new Map<string, Question[]>();
  for (const q of shuffle(pool)) {
    const key = q.topics[0] ?? "General";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(q);
  }
  const queues = shuffle([...groups.values()]);
  const picked: Question[] = [];
  while (picked.length < n && queues.some((g) => g.length)) {
    for (const g of queues) if (g.length && picked.length < n) picked.push(g.shift()!);
  }
  return shuffle(picked);
}

/** What the browser sees during an attempt: no correct flags, no explanations. */
export type PublicQuestion = {
  id: string;
  difficulty: Question["difficulty"];
  topics: string[];
  title: string;
  scenario: string;
  code?: Question["code"];
  prompt: string;
  choices: string[];
};

type Bank = Awaited<ReturnType<typeof examBank>>;

function publicQuestion(aq: AttemptQuestion, bank: Bank): PublicQuestion {
  const q = bank.question(aq.id);
  // Keep the slot when a question has been removed from the bank, so answer positions still line up.
  if (!q)
    return {
      id: aq.id,
      difficulty: "Beginner",
      topics: [],
      title: "Question retired",
      scenario: "This question was removed from the bank after the attempt started.",
      prompt: "It counts as correct whatever you pick.",
      choices: aq.order.map(() => "—"),
    };
  return {
    id: q.id,
    difficulty: q.difficulty,
    topics: q.topics,
    title: q.title,
    scenario: q.scenario,
    code: q.code,
    prompt: q.prompt,
    choices: aq.order.map((i) => q.choices[i].label),
  };
}

type AttemptRow = typeof examAttempt.$inferSelect;

/** The pool or a transaction on it. */
type Db = ReturnType<typeof getDb> | Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

const isOpen = (a: AttemptRow, now = Date.now()) =>
  !a.submittedAt && now <= a.expiresAt.getTime() + SUBMIT_GRACE_SECONDS * 1000;

export type ExamStatus = {
  level: string;
  available: boolean;
  poolSize: number;
  attempts: number;
  passed: boolean;
  bestPct: number | null;
  /** Attempt in progress, if any. */
  openAttemptId: string | null;
  /** When the next attempt may start (after a fail), ISO string. */
  nextAttemptAt: string | null;
  history: {
    id: string;
    pct: number | null;
    passed: boolean | null;
    late: boolean;
    /** Ended by the proctor (left the exam). */
    terminated: boolean;
    /** An admin voided the result after review. */
    voided: boolean;
    startedAt: string;
    submittedAt: string | null;
  }[];
};

const pct = (a: AttemptRow) => (a.score === null ? null : Math.round((a.score / a.total) * 100));

export async function examStatuses(userId: string, db: Db = getDb()): Promise<ExamStatus[]> {
  // Close out attempts whose time ran out without a submit.
  await expireAbandoned(userId, db);
  const rows = await db
    .select()
    .from(examAttempt)
    .where(eq(examAttempt.userId, userId))
    .orderBy(desc(examAttempt.startedAt));
  const bank = await examBank();
  const proctor = await sessionsFor(
    db,
    "exam",
    rows.slice(0, 200).map((r) => r.id),
  );
  return Object.entries(examRules).map(([level, rules]) => {
    const mine = rows.filter((r) => r.level === level);
    const submitted = mine.filter((r) => r.submittedAt);
    // expireAbandoned graded every timed-out attempt, so anything unsubmitted is open (or not begun yet).
    const open = mine.find((r) => !r.submittedAt);
    const last = submitted[0];
    const lastProctor = last ? proctor.get(last.id) : undefined;
    // Leaving a proctored exam costs a day, unless an admin excused it.
    const waitMs =
      lastProctor?.review === "excused"
        ? 0
        : lastProctor?.status === "terminated"
          ? TERMINATED_COOLDOWN_HOURS * 3_600_000
          : rules.cooldownMinutes * 60_000;
    const cooldownUntil = last && !last.passed ? last.submittedAt!.getTime() + waitMs : 0;
    const poolSize = bank.pool(level).length;
    return {
      level,
      available: poolSize >= rules.questions,
      poolSize,
      attempts: submitted.length,
      passed: submitted.some((r) => r.passed),
      bestPct: submitted.reduce<number | null>((b, r) => Math.max(b ?? 0, pct(r) ?? 0), null),
      openAttemptId: open?.id ?? null,
      nextAttemptAt: cooldownUntil > Date.now() ? new Date(cooldownUntil).toISOString() : null,
      history: submitted.slice(0, 10).map((r) => ({
        id: r.id,
        pct: pct(r),
        passed: r.passed,
        late: r.late,
        terminated: proctor.get(r.id)?.status === "terminated",
        voided: proctor.get(r.id)?.review === "voided",
        startedAt: r.startedAt.toISOString(),
        submittedAt: r.submittedAt?.toISOString() ?? null,
      })),
    };
  });
}

/**
 * Grades expired, never-submitted attempts as fails so the timer can't be dodged by closing the tab.
 * An attempt whose proctored session never began has shown no questions and its clock hasn't
 * started, so it stays open until the learner begins it. Returns the attempts that are still open.
 */
async function expireAbandoned(userId: string, db: Db = getDb()): Promise<AttemptRow[]> {
  const unsubmitted = await db
    .select()
    .from(examAttempt)
    .where(and(eq(examAttempt.userId, userId), isNull(examAttempt.submittedAt)));
  const begun = await sessionsFor(
    db,
    "exam",
    unsubmitted.map((a) => a.id),
  );
  const open: AttemptRow[] = [];
  for (const a of unsubmitted) {
    if (!begun.has(a.id) || isOpen(a)) {
      open.push(a);
      continue;
    }
    await db.transaction(async (tx) => {
      await lockSession(tx, "exam", a.id);
      // Re-read under the lock: a submit or a terminate may have just closed it.
      const [cur] = await tx.select().from(examAttempt).where(eq(examAttempt.id, a.id));
      if (!cur || cur.submittedAt || isOpen(cur)) return;
      await tx
        .update(examAttempt)
        .set({ submittedAt: cur.expiresAt, score: 0, passed: false, late: true, answers: cur.questions.map(() => null) })
        .where(eq(examAttempt.id, a.id));
      await finishSession(tx, "exam", a.id, cur.expiresAt);
    });
  }
  return open;
}

export class ExamError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export type AttemptView = {
  id: string;
  level: string;
  startedAt: string;
  expiresAt: string;
  serverNow: string;
  passPct: number;
  /** Empty for an open attempt until the proctored session begins. */
  questions: PublicQuestion[];
  result: AttemptResult | null;
  /** Null before the proctored session begins. */
  proctor: (ProctorState & { review: "cleared" | "voided" | "excused" | null }) | null;
  /** Shown as a watermark during the attempt. */
  candidate?: string;
};

export type AttemptResult = {
  score: number;
  total: number;
  pct: number;
  passed: boolean;
  late: boolean;
  submittedAt: string;
  topics: { topic: string; correct: number; total: number }[];
  review: {
    id: string;
    /** Shown-order index the learner picked, or null. */
    picked: number | null;
    /** Shown-order index of the right answer; null when held back (wrong answer in a failed attempt) or retired. */
    correct: number | null;
    /** Explanations in shown order. */
    explanations: string[];
    takeaway: string;
  }[];
  /** True when the review is withheld because a retake is in progress. */
  reviewHidden?: boolean;
};

/** Starts a new attempt, or returns the one already running (so refreshing can't re-roll questions). */
export async function startAttempt(userId: string, level: string): Promise<string> {
  if (!Object.hasOwn(examRules, level)) throw new ExamError("This level has no exam.", 404);
  if (isProLevel(level) && !(await hasPro(userId))) throw new ExamError("This exam is part of Pro. Upgrade to take it.", 402);
  const rules = examRules[level];
  // One start at a time per learner and level, so parallel requests can't open several attempts.
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`exam:${userId}:${level}`}))`);
    const status = (await examStatuses(userId, tx)).find((s) => s.level === level)!;
    if (status.openAttemptId) return status.openAttemptId;
    if (!status.available) throw new ExamError("This exam isn't open yet.", 409);
    if (status.nextAttemptAt) throw new ExamError("Take a short break and review before retrying.", 429);

    const picked = draw((await examBank()).pool(level), rules.questions);
    const questions: AttemptQuestion[] = picked.map((q) => ({ id: q.id, order: shuffle(q.choices.map((_, i) => i)) }));
    const id = randomBytes(12).toString("base64url");
    const now = new Date();
    await tx.insert(examAttempt).values({
      id,
      userId,
      level,
      questions,
      total: questions.length,
      passPct: rules.passPct,
      startedAt: now,
      expiresAt: new Date(now.getTime() + rules.minutes * 60_000),
    });
    return id;
  });
}

async function loadAttempt(userId: string, id: string) {
  const [a] = await getDb()
    .select()
    .from(examAttempt)
    .where(and(eq(examAttempt.id, id), eq(examAttempt.userId, userId)));
  if (!a) throw new ExamError("Attempt not found.", 404);
  return a;
}

/** hideReview: a retake of this level is open, so no answers may be shown. */
function resultFor(a: AttemptRow, bank: Bank, hideReview = false): AttemptResult | null {
  if (!a.submittedAt || a.score === null || !a.answers) return null;
  const topics = new Map<string, { correct: number; total: number }>();
  const review = a.questions.map((aq, i) => {
    const q = bank.question(aq.id);
    // A retired question was graded as correct, so show whatever was picked as right.
    const correct = q ? aq.order.findIndex((orig) => q.choices[orig].correct) : (a.answers![i] ?? null);
    const picked = a.answers![i] ?? null;
    for (const t of q?.topics ?? []) {
      const s = topics.get(t) ?? { correct: 0, total: 0 };
      s.total++;
      if (picked === correct) s.correct++;
      topics.set(t, s);
    }
    // After a fail, a wrong answer shows as wrong but the right option stays secret,
    // so the small exam pools can't be memorised from one attempt to the next.
    const reveal = Boolean(a.passed) || picked === correct;
    return {
      id: aq.id,
      picked,
      correct: reveal ? correct : null,
      explanations: q && reveal ? aq.order.map((orig) => q.choices[orig].explanation) : [],
      takeaway: reveal ? (q?.takeaway ?? "") : "",
    };
  });
  return {
    score: a.score,
    total: a.total,
    pct: Math.round((a.score / a.total) * 100),
    passed: Boolean(a.passed),
    late: a.late,
    submittedAt: a.submittedAt.toISOString(),
    topics: [...topics].map(([topic, s]) => ({ topic, ...s })).sort((x, y) => x.correct / x.total - y.correct / y.total),
    ...(hideReview ? { review: [], reviewHidden: true } : { review }),
  };
}

/**
 * An attempt as the learner sees it. Questions of an open attempt only come with
 * `withQuestions`, which beginProctored sets once the proctored session is running.
 */
export async function viewAttempt(userId: string, id: string, withQuestions = false): Promise<AttemptView> {
  // Sequential: expiring first means an attempt whose time ran out loads already graded.
  const open = await expireAbandoned(userId);
  const a = await loadAttempt(userId, id);
  // While a retake of this level is open, older attempts' answers stay hidden (no second-tab lookups).
  const retakeOpen = open.some((o) => o.level === a.level && o.id !== a.id);
  const bank = await examBank();
  const s = (await sessionsFor(getDb(), "exam", [a.id])).get(a.id);
  const showQuestions = Boolean(a.submittedAt) || withQuestions;
  return {
    id: a.id,
    level: a.level,
    startedAt: a.startedAt.toISOString(),
    expiresAt: a.expiresAt.toISOString(),
    serverNow: new Date().toISOString(),
    passPct: a.passPct,
    questions: showQuestions ? a.questions.map((aq) => publicQuestion(aq, bank)) : [],
    result: resultFor(a, bank, retakeOpen),
    proctor: s ? { status: s.status, strikes: s.strikes, maxStrikes: MAX_STRIKES, endReason: s.endReason, review: s.review } : null,
  };
}

/** Grades an attempt. A pass records the "exam:<level>" completion, which carries XP and gates badges and rank. */
export async function submitAttempt(userId: string, id: string, answers: unknown): Promise<AttemptView> {
  const a = await loadAttempt(userId, id);
  if (a.submittedAt) return viewAttempt(userId, id);
  // Questions only reach the browser through a proctored session, so an attempt without one has nothing to grade.
  if (!(await sessionsFor(getDb(), "exam", [a.id])).has(a.id))
    throw new ExamError("Start the proctored session before submitting.", 409);
  const list = Array.isArray(answers) ? answers : [];
  const clean = a.questions.map((aq, i) => {
    const v = list[i];
    return Number.isInteger(v) && v >= 0 && v < aq.order.length ? (v as number) : null;
  });
  const late = Date.now() > a.expiresAt.getTime() + SUBMIT_GRACE_SECONDS * 1000;
  const bank = await examBank();
  const score = late
    ? 0
    : a.questions.reduce((sum, aq, i) => {
        const q = bank.question(aq.id);
        const pick = clean[i];
        // A question retired from the bank mid-attempt counts as correct, so it can't cost a pass.
        if (!q) return sum + 1;
        return sum + (pick !== null && q.choices[aq.order[pick]]?.correct ? 1 : 0);
      }, 0);
  const passed = !late && score * 100 >= a.passPct * a.total;

  // Under the proctor lock, so a strike arriving mid-submit can't also end this attempt.
  const graded = await getDb().transaction(async (tx) => {
    await lockSession(tx, "exam", id);
    const updated = await tx
      .update(examAttempt)
      .set({ answers: clean, score, passed, late, submittedAt: new Date() })
      .where(and(eq(examAttempt.id, id), isNull(examAttempt.submittedAt)))
      .returning({ id: examAttempt.id });
    if (!updated.length) return false;
    if (passed)
      await tx
        .insert(completion)
        .values({ userId, activityId: `exam:${a.level}`, kind: "exam", xp: XP.exam })
        .onConflictDoNothing();
    await finishSession(tx, "exam", id);
    return true;
  });
  // Outside the lock: the league award takes its own per-member lock and never blocks the grade.
  if (passed && graded) await awardLeagueXpSafely(userId, `exam:${a.level}`, LEAGUE_XP.exam);
  return viewAttempt(userId, id);
}

/** Ends an attempt the proctor terminated: graded as a fail with no score. */
async function terminateAttempt(db: Db, a: AttemptRow) {
  await db
    .update(examAttempt)
    .set({ submittedAt: new Date(), score: 0, passed: false, answers: a.questions.map(() => null) })
    .where(and(eq(examAttempt.id, a.id), isNull(examAttempt.submittedAt)));
}

/**
 * Starts (or resumes) the proctored session for an open attempt and returns its questions.
 * The exam clock restarts when the session first begins, so reading the rules costs no time.
 * Resuming is a strike, and can end the attempt.
 */
export async function beginProctored(userId: string, id: string, detail: unknown): Promise<AttemptView> {
  await expireAbandoned(userId);
  await loadAttempt(userId, id);
  const live = await getDb().transaction(async (tx) => {
    await lockSession(tx, "exam", id);
    const [a] = await tx.select().from(examAttempt).where(eq(examAttempt.id, id));
    if (a.submittedAt) return false;
    const started = (await sessionsFor(tx, "exam", [id])).has(id);
    // Time ran out while away: viewAttempt below grades it as late.
    if (started && !isOpen(a)) return false;
    const r = await beginSession(tx, "exam", id, userId, detail);
    if (!r.resumed) {
      const now = new Date();
      const minutes = examRules[a.level]?.minutes ?? Math.round((a.expiresAt.getTime() - a.startedAt.getTime()) / 60_000);
      await tx
        .update(examAttempt)
        .set({ startedAt: now, expiresAt: new Date(now.getTime() + minutes * 60_000) })
        .where(and(eq(examAttempt.id, id), isNull(examAttempt.submittedAt)));
    }
    if (r.terminated) await terminateAttempt(tx, a);
    return !r.terminated;
  });
  const view = await viewAttempt(userId, id, live);
  const [u] = await getDb().select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, userId));
  return { ...view, candidate: u?.name ?? "" };
}

/**
 * Browser events for an open attempt. A strike past the limit ends the attempt. Events for an
 * attempt that was already submitted or ran out of time are ignored.
 */
export async function proctorEvents(userId: string, id: string, events: IncomingEvent[]): Promise<ProctorState & { ended: boolean }> {
  await expireAbandoned(userId);
  await loadAttempt(userId, id);
  return getDb().transaction(async (tx) => {
    await lockSession(tx, "exam", id);
    const [a] = await tx.select().from(examAttempt).where(eq(examAttempt.id, id));
    if (a.submittedAt || !isOpen(a)) {
      const state = await sessionState(tx, "exam", id);
      if (!state) throw new ExamError("This attempt has no proctored session.", 409);
      return { ...state, ended: true };
    }
    const r = await recordEvents(tx, "exam", id, userId, events);
    if (!r) throw new ExamError("This attempt has no proctored session.", 409);
    if (r.terminated) await terminateAttempt(tx, a);
    return { ...r.state, ended: r.terminated || r.state.status !== "active" };
  });
}

/**
 * An admin's decision on a flagged or terminated exam session.
 * cleared: the result stands. voided: a pass is withdrawn (and its XP and league XP, unless another pass exists).
 * excused: a terminated attempt skips the long cooldown so the learner can retry now.
 */
export async function reviewExamSession(adminId: string, proctorId: string, decision: unknown, note: unknown) {
  if (decision !== "cleared" && decision !== "voided" && decision !== "excused") throw new ExamError("Pick cleared, voided or excused.");
  const refId = proctorId.startsWith("exam:") ? proctorId.slice(5) : "";
  const db = getDb();
  await db.transaction(async (tx) => {
    const [a] = await tx.select().from(examAttempt).where(eq(examAttempt.id, refId));
    if (!a || sessionId("exam", a.id) !== proctorId) throw new ExamError("Session not found.", 404);
    await lockSession(tx, "exam", a.id);
    const current = (await sessionsFor(tx, "exam", [a.id])).get(a.id);
    if (!current) throw new ExamError("Session not found.", 404);
    if (current.status === "active") throw new ExamError("This attempt is still in progress.", 409);
    if (current.review === "voided") throw new ExamError("A voided result is final.", 409);
    if (decision === "excused" && current.status !== "terminated") throw new ExamError("Only an ended attempt can be excused.");
    if (decision === "voided" && !a.passed) throw new ExamError("Only a pass can be voided.");
    const s = await markReviewed(tx, proctorId, decision, adminId, typeof note === "string" ? note : "");
    if (!s) throw new ExamError("Session not found.", 404);
    if (decision !== "voided" || !a.passed) return;
    await tx.update(examAttempt).set({ passed: false }).where(eq(examAttempt.id, a.id));
    const [other] = await tx
      .select({ id: examAttempt.id })
      .from(examAttempt)
      .where(and(eq(examAttempt.userId, a.userId), eq(examAttempt.level, a.level), eq(examAttempt.passed, true)))
      .limit(1);
    if (!other) {
      await tx
        .delete(completion)
        .where(and(eq(completion.userId, a.userId), eq(completion.activityId, `exam:${a.level}`)));
      await revokeLeagueXp(tx, a.userId, `exam:${a.level}`);
    }
  });
}
