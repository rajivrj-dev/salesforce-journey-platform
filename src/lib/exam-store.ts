import "server-only";
import { randomBytes, randomInt } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { AttemptQuestion } from "@/db/schema";
import { examPool, examQuestion } from "@/lib/exam-bank";
import { examRules, SUBMIT_GRACE_SECONDS } from "@/lib/exam-rules";
import { XP } from "@/lib/gamification";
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

function publicQuestion(aq: AttemptQuestion): PublicQuestion | null {
  const q = examQuestion(aq.id);
  if (!q) return null;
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
  history: { id: string; pct: number | null; passed: boolean | null; late: boolean; startedAt: string; submittedAt: string | null }[];
};

const pct = (a: AttemptRow) => (a.score === null ? null : Math.round((a.score / a.total) * 100));

export async function examStatuses(userId: string): Promise<ExamStatus[]> {
  // Close out attempts whose time ran out without a submit.
  await expireAbandoned(userId);
  const rows = await getDb()
    .select()
    .from(examAttempt)
    .where(eq(examAttempt.userId, userId))
    .orderBy(desc(examAttempt.startedAt));
  return Object.entries(examRules).map(([level, rules]) => {
    const mine = rows.filter((r) => r.level === level);
    const submitted = mine.filter((r) => r.submittedAt);
    const open = mine.find((r) => isOpen(r));
    const last = submitted[0];
    const cooldownUntil =
      last && !last.passed ? last.submittedAt!.getTime() + rules.cooldownMinutes * 60_000 : 0;
    const poolSize = examPool(level).length;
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
        startedAt: r.startedAt.toISOString(),
        submittedAt: r.submittedAt?.toISOString() ?? null,
      })),
    };
  });
}

/** Grades expired, never-submitted attempts as fails so the timer can't be dodged by closing the tab. */
async function expireAbandoned(userId: string) {
  const db = getDb();
  const open = await db
    .select()
    .from(examAttempt)
    .where(and(eq(examAttempt.userId, userId), isNull(examAttempt.submittedAt)));
  for (const a of open) {
    if (isOpen(a)) continue;
    await db
      .update(examAttempt)
      .set({ submittedAt: a.expiresAt, score: 0, passed: false, late: true, answers: a.questions.map(() => null) })
      .where(and(eq(examAttempt.id, a.id), isNull(examAttempt.submittedAt)));
  }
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
  questions: PublicQuestion[];
  result: AttemptResult | null;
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
    /** Shown-order index of the right answer. */
    correct: number;
    /** Explanations in shown order. */
    explanations: string[];
    takeaway: string;
  }[];
};

/** Starts a new attempt, or returns the one already running (so refreshing can't re-roll questions). */
export async function startAttempt(userId: string, level: string): Promise<string> {
  const rules = examRules[level];
  if (!rules) throw new ExamError("This level has no exam.", 404);
  const statuses = await examStatuses(userId);
  const status = statuses.find((s) => s.level === level)!;
  if (status.openAttemptId) return status.openAttemptId;
  if (!status.available) throw new ExamError("This exam isn't open yet.", 409);
  if (status.nextAttemptAt) throw new ExamError("Take a short break and review before retrying.", 429);

  const picked = draw(examPool(level), rules.questions);
  const questions: AttemptQuestion[] = picked.map((q) => ({ id: q.id, order: shuffle(q.choices.map((_, i) => i)) }));
  const id = randomBytes(12).toString("base64url");
  const now = new Date();
  await getDb()
    .insert(examAttempt)
    .values({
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
}

async function loadAttempt(userId: string, id: string) {
  const [a] = await getDb()
    .select()
    .from(examAttempt)
    .where(and(eq(examAttempt.id, id), eq(examAttempt.userId, userId)));
  if (!a) throw new ExamError("Attempt not found.", 404);
  return a;
}

function resultFor(a: AttemptRow): AttemptResult | null {
  if (!a.submittedAt || a.score === null || !a.answers) return null;
  const topics = new Map<string, { correct: number; total: number }>();
  const review = a.questions.map((aq, i) => {
    const q = examQuestion(aq.id);
    const correct = q ? aq.order.findIndex((orig) => q.choices[orig].correct) : -1;
    const picked = a.answers![i] ?? null;
    for (const t of q?.topics ?? []) {
      const s = topics.get(t) ?? { correct: 0, total: 0 };
      s.total++;
      if (picked === correct) s.correct++;
      topics.set(t, s);
    }
    return {
      id: aq.id,
      picked,
      correct,
      explanations: q ? aq.order.map((orig) => q.choices[orig].explanation) : [],
      takeaway: q?.takeaway ?? "",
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
    review,
  };
}

export async function viewAttempt(userId: string, id: string): Promise<AttemptView> {
  await expireAbandoned(userId);
  const a = await loadAttempt(userId, id);
  return {
    id: a.id,
    level: a.level,
    startedAt: a.startedAt.toISOString(),
    expiresAt: a.expiresAt.toISOString(),
    serverNow: new Date().toISOString(),
    passPct: a.passPct,
    questions: a.questions.map(publicQuestion).filter((q): q is PublicQuestion => q !== null),
    result: resultFor(a),
  };
}

/** Grades an attempt. A pass records the "exam:<level>" completion, which carries XP and gates badges and rank. */
export async function submitAttempt(userId: string, id: string, answers: unknown): Promise<AttemptView> {
  const a = await loadAttempt(userId, id);
  if (a.submittedAt) return viewAttempt(userId, id);
  const list = Array.isArray(answers) ? answers : [];
  const clean = a.questions.map((aq, i) => {
    const v = list[i];
    return Number.isInteger(v) && v >= 0 && v < aq.order.length ? (v as number) : null;
  });
  const late = Date.now() > a.expiresAt.getTime() + SUBMIT_GRACE_SECONDS * 1000;
  const score = late
    ? 0
    : a.questions.reduce((sum, aq, i) => {
        const q = examQuestion(aq.id);
        const pick = clean[i];
        return sum + (q && pick !== null && q.choices[aq.order[pick]]?.correct ? 1 : 0);
      }, 0);
  const passed = !late && score * 100 >= a.passPct * a.total;

  const db = getDb();
  const updated = await db
    .update(examAttempt)
    .set({ answers: clean, score, passed, late, submittedAt: new Date() })
    .where(and(eq(examAttempt.id, id), isNull(examAttempt.submittedAt)))
    .returning({ id: examAttempt.id });
  if (updated.length && passed) {
    await db
      .insert(completion)
      .values({ userId, activityId: `exam:${a.level}`, kind: "exam", xp: XP.exam })
      .onConflictDoNothing();
  }
  return viewAttempt(userId, id);
}
