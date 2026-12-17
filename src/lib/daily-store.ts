import "server-only";
import { createHmac } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { AttemptQuestion } from "@/db/schema";
import { dayEndsAt, utcDay, shiftDay } from "@/lib/day";
import { DAILY_QUESTIONS, FREEZE_EVERY_DAILIES, LEAGUE_XP, MAX_FREEZES, START_FREEZES } from "@/lib/engagement-rules";
import { XP } from "@/lib/gamification";
import { awardLeagueXpSafely } from "@/lib/league-store";
import { practiceSnapshot } from "@/lib/question-store";
import type { Question } from "@/content/question-bank/types";

/**
 * The daily challenge: five practice questions a day, the same for everyone (UTC day),
 * graded on the server. Finishing it records "daily:<day>" (XP, streak), league XP, and
 * counts towards a streak freeze. Exam-only questions are never used.
 */

const { dailyAttempt, dailyChallenge, completion, memberEngagement } = schema;

/** A submit that started before midnight UTC still counts for its day if it lands within this window. */
const LATE_GRACE_MS = 30 * 60_000;

/** Deterministic, hard-to-predict random numbers for a day (salted with the auth secret when set). */
function seeded(day: string) {
  const key = process.env.BETTER_AUTH_SECRET ?? "sfj";
  let counter = 0;
  let pool: Buffer = Buffer.alloc(0);
  return (n: number) => {
    if (pool.length < 4) {
      pool = createHmac("sha256", key).update(`daily:${day}:${counter++}`).digest();
    }
    const v = pool.readUInt32BE(0);
    pool = pool.subarray(4);
    return v % n;
  };
}

function shuffled<T>(items: T[], rand: (n: number) => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** One question from each practice bank in turn, so a day mixes levels and topics. */
function pick(pool: (Question & { bank: string })[], day: string): AttemptQuestion[] {
  const rand = seeded(day);
  const sorted = [...pool].sort((a, b) => a.id.localeCompare(b.id));
  const byBank = new Map<string, Question[]>();
  for (const q of shuffled(sorted, rand)) {
    if (!byBank.has(q.bank)) byBank.set(q.bank, []);
    byBank.get(q.bank)!.push(q);
  }
  const queues = shuffled([...byBank.keys()].sort(), rand).map((b) => byBank.get(b)!);
  const out: Question[] = [];
  while (out.length < DAILY_QUESTIONS && queues.some((q) => q.length)) {
    for (const q of queues) if (q.length && out.length < DAILY_QUESTIONS) out.push(q.shift()!);
  }
  return out.map((q) => ({ id: q.id, order: shuffled(q.choices.map((_, i) => i), rand) }));
}

/** The day's questions, fixed on first use. */
async function challengeFor(day: string): Promise<AttemptQuestion[]> {
  const db = getDb();
  const [have] = await db.select().from(dailyChallenge).where(eq(dailyChallenge.day, day));
  if (have) return have.questions;
  const snap = await practiceSnapshot();
  const questions = pick(snap.pool(), day);
  if (!questions.length) return [];
  await db.insert(dailyChallenge).values({ day, questions }).onConflictDoNothing();
  const [row] = await db.select().from(dailyChallenge).where(eq(dailyChallenge.day, day));
  return row.questions;
}

export class DailyError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export type DailyQuestion = {
  id: string;
  difficulty: Question["difficulty"];
  topics: string[];
  title: string;
  scenario: string;
  code?: Question["code"];
  prompt: string;
  choices: string[];
};

export type DailyResult = {
  score: number;
  total: number;
  leagueXp: number;
  /** Per question, in order: what was picked, which was right (shown-order indexes), and why. */
  review: { picked: number | null; correct: number; explanations: string[]; takeaway: string }[];
};

export type DailyView = {
  day: string;
  /** When the next challenge opens (ISO). */
  nextAt: string;
  questions: DailyQuestion[];
  result: DailyResult | null;
  /** True when a freeze was earned by this submit. */
  freezeEarned?: boolean;
};

type Snap = Awaited<ReturnType<typeof practiceSnapshot>>;

function retiredStub(aq: AttemptQuestion): DailyQuestion {
  return {
    id: aq.id,
    difficulty: "Beginner",
    topics: [],
    title: "Question retired",
    scenario: "This question was taken out of the bank today.",
    prompt: "It counts as correct whatever you pick.",
    choices: aq.order.map(() => "—"),
  };
}

function publicQuestion(aq: AttemptQuestion, snap: Snap): DailyQuestion {
  const q = snap.question(aq.id);
  if (!q) return retiredStub(aq);
  return {
    id: q.id,
    difficulty: q.difficulty,
    topics: q.topics,
    title: q.title,
    scenario: q.scenario,
    ...(q.code ? { code: q.code } : {}),
    prompt: q.prompt,
    choices: aq.order.map((i) => q.choices[i].label),
  };
}

function grade(questions: AttemptQuestion[], answers: (number | null)[], snap: Snap) {
  let score = 0;
  const review = questions.map((aq, i) => {
    const q = snap.question(aq.id);
    const picked = answers[i] ?? null;
    if (!q) {
      score++;
      return { picked, correct: picked ?? 0, explanations: aq.order.map(() => ""), takeaway: "" };
    }
    const correct = aq.order.findIndex((o) => q.choices[o].correct);
    if (picked === correct) score++;
    return { picked, correct, explanations: aq.order.map((o) => q.choices[o].explanation), takeaway: q.takeaway };
  });
  return { score, review };
}

export const leagueXpForDaily = (score: number) => LEAGUE_XP.dailyBase + LEAGUE_XP.dailyPerCorrect * score;

/** Today's challenge for a member, with their result once they have submitted. */
export async function dailyView(userId: string): Promise<DailyView> {
  const day = utcDay();
  const [questions, snap, [attempt]] = await Promise.all([
    challengeFor(day),
    practiceSnapshot(),
    getDb()
      .select()
      .from(dailyAttempt)
      .where(and(eq(dailyAttempt.userId, userId), eq(dailyAttempt.day, day))),
  ]);
  const view: DailyView = {
    day,
    nextAt: dayEndsAt(day).toISOString(),
    questions: questions.map((aq) => publicQuestion(aq, snap)),
    result: null,
  };
  if (attempt) {
    const { review } = grade(questions, attempt.answers, snap);
    view.result = { score: attempt.score, total: attempt.total, leagueXp: leagueXpForDaily(attempt.score), review };
  }
  return view;
}

/** Grades and records a member's answers. The first submit for a day is final. */
export async function submitDaily(userId: string, body: { day?: unknown; answers?: unknown }): Promise<DailyView> {
  const now = Date.now();
  const today = utcDay(new Date(now));
  const day = body.day;
  const lateOk = day === shiftDay(today, -1) && now - Date.parse(`${today}T00:00:00Z`) <= LATE_GRACE_MS;
  if (day !== today && !lateOk) throw new DailyError("That challenge has closed. Try today's.", 409);

  const questions = await challengeFor(day);
  if (!questions.length) throw new DailyError("There is no challenge today.", 404);
  const list = Array.isArray(body.answers) ? body.answers : [];
  const answers = questions.map((aq, i) => {
    const v = list[i];
    return Number.isInteger(v) && v >= 0 && v < aq.order.length ? (v as number) : null;
  });
  const snap = await practiceSnapshot();
  const { score } = grade(questions, answers, snap);

  const db = getDb();
  let freezeEarned = false;
  const inserted = await db.transaction(async (tx) => {
    const rows = await tx
      .insert(dailyAttempt)
      .values({ userId, day, answers, score, total: questions.length })
      .onConflictDoNothing()
      .returning({ day: dailyAttempt.day });
    if (!rows.length) return false;
    await tx
      .insert(completion)
      .values({ userId, activityId: `daily:${day}`, kind: "daily", xp: XP.daily })
      .onConflictDoNothing();
    // Every FREEZE_EVERY_DAILIES-th challenge earns a streak freeze, up to MAX_FREEZES held.
    await tx.insert(memberEngagement).values({ userId, freezes: START_FREEZES }).onConflictDoNothing();
    const [eng] = await tx
      .update(memberEngagement)
      .set({ dailiesCounted: sql`${memberEngagement.dailiesCounted} + 1`, updatedAt: new Date() })
      .where(eq(memberEngagement.userId, userId))
      .returning({ counted: memberEngagement.dailiesCounted, freezes: memberEngagement.freezes });
    if (eng.counted % FREEZE_EVERY_DAILIES === 0 && eng.freezes < MAX_FREEZES) {
      await tx
        .update(memberEngagement)
        .set({ freezes: sql`least(${memberEngagement.freezes} + 1, ${MAX_FREEZES})` })
        .where(eq(memberEngagement.userId, userId));
      freezeEarned = true;
    }
    return true;
  });
  if (inserted) await awardLeagueXpSafely(userId, `daily:${day}`, leagueXpForDaily(score));

  const view = day === today ? await dailyView(userId) : await viewFor(userId, day, snap);
  return { ...view, freezeEarned };
}

/** A past day's result (the late-grace path). */
async function viewFor(userId: string, day: string, snap: Snap): Promise<DailyView> {
  const questions = await challengeFor(day);
  const [attempt] = await getDb()
    .select()
    .from(dailyAttempt)
    .where(and(eq(dailyAttempt.userId, userId), eq(dailyAttempt.day, day)));
  const { review } = grade(questions, attempt?.answers ?? [], snap);
  return {
    day,
    nextAt: dayEndsAt(day).toISOString(),
    questions: questions.map((aq) => publicQuestion(aq, snap)),
    result: attempt ? { score: attempt.score, total: attempt.total, leagueXp: leagueXpForDaily(attempt.score), review } : null,
  };
}

/** Whether the member has done today's challenge, for the home card. */
export async function dailyStatus(userId: string) {
  const day = utcDay();
  const [attempt] = await getDb()
    .select({ score: dailyAttempt.score, total: dailyAttempt.total })
    .from(dailyAttempt)
    .where(and(eq(dailyAttempt.userId, userId), eq(dailyAttempt.day, day)));
  return { day, nextAt: dayEndsAt(day).toISOString(), done: Boolean(attempt), score: attempt?.score ?? null, total: attempt?.total ?? DAILY_QUESTIONS };
}

