import "server-only";
import { and, asc, eq, inArray, like, sql } from "drizzle-orm";
import { getDb, isDbConfigured, schema } from "@/db";
import type { Question, QuestionChoice, QuestionDifficulty, QuestionTopic } from "@/content/question-bank/types";
import { banks as seedPracticeBanks } from "@/content/question-bank";
import { questions as seedExamFundamentals } from "@/content/question-bank/exam-fundamentals";
import { questions as seedExamAdmin } from "@/content/question-bank/exam-admin";
import { questions as seedExamPd1 } from "@/content/question-bank/exam-platform-developer-1";
import { questions as seedExamPd2 } from "@/content/question-bank/exam-platform-developer-2";
import { questions as seedExamArc } from "@/content/question-bank/exam-architect-thinking";
import { questions as seedExamWar } from "@/content/question-bank/exam-war-rooms";
import { questions as seedExamDom } from "@/content/question-bank/exam-domain-architectures";
import { questions as seedExamMock } from "@/content/question-bank/exam-mock-project";
import {
  difficulties,
  getBank,
  isLongest,
  lengthTell,
  levelSlugs,
  LONGEST_SHARE_LIMIT,
  topicList,
  type BankKind,
  type QuestionStatus,
} from "@/lib/question-banks";

/**
 * The question bank, stored in Postgres (table "question").
 *
 * The code files in src/content/question-bank are the seed: on first use each of their
 * questions is inserted with its original id, unless a row with that id already exists.
 * After that the database is the source of truth, edited from /admin/questions.
 *
 * Exam rows are never sent to the browser except to admins. Without a database
 * (local builds) the seed files are used read-only.
 */

const { question } = schema;
type Row = typeof question.$inferSelect;

export type StoredQuestion = Question & {
  bank: string;
  kind: BankKind;
  status: QuestionStatus;
  source: "seed" | "admin" | "ai";
  sort: number;
  note: string | null;
  updatedAt: string;
};

/* ---------- Seed ---------- */

const seedExamBanks: Record<string, Question[]> = {
  "exam-fundamentals": seedExamFundamentals,
  "exam-admin": seedExamAdmin,
  "exam-platform-developer-1": seedExamPd1,
  "exam-platform-developer-2": seedExamPd2,
  "exam-architect-thinking": seedExamArc,
  "exam-war-rooms": seedExamWar,
  "exam-domain-architectures": seedExamDom,
  "exam-mock-project": seedExamMock,
};

function seedRows(): (typeof question.$inferInsert)[] {
  const rows: (typeof question.$inferInsert)[] = [];
  const add = (bank: string, kind: BankKind, list: Question[]) =>
    list.forEach((q, i) =>
      rows.push({
        id: q.id,
        bank,
        kind,
        status: "published",
        source: "seed",
        level: q.level,
        difficulty: q.difficulty,
        topics: q.topics,
        title: q.title,
        scenario: q.scenario,
        code: q.code ?? null,
        prompt: q.prompt,
        choices: q.choices,
        takeaway: q.takeaway,
        minutes: q.minutes ?? null,
        sort: i,
        publishedAt: new Date(),
      }),
    );
  for (const [bank, list] of Object.entries(seedPracticeBanks)) add(bank, "practice", list);
  for (const [bank, list] of Object.entries(seedExamBanks)) add(bank, "exam", list);
  return rows;
}

/** Seed files as stored questions, for builds without a database. */
function seedOnly(): StoredQuestion[] {
  return seedRows().map((r) => toStored({ ...r, note: null, createdBy: null, createdAt: new Date(), updatedAt: new Date(), publishedAt: null } as Row));
}

let seeded: Promise<void> | null = null;

/** Inserts seed questions whose id isn't in the table yet. Never overwrites an edited or retired row. */
function ensureSeeded() {
  seeded ??= (async () => {
    const rows = seedRows();
    const db = getDb();
    const have = new Set(
      (await db.select({ id: question.id }).from(question).where(inArray(question.id, rows.map((r) => r.id)))).map((r) => r.id),
    );
    const missing = rows.filter((r) => !have.has(r.id));
    if (missing.length) await db.insert(question).values(missing).onConflictDoNothing();
  })().catch((e) => {
    seeded = null; // try again on the next request
    throw e;
  });
  return seeded;
}

/* ---------- Cache ---------- */

/** Published and retired questions, refreshed at most every 30 s per server instance (and at once after an admin edit). */
const TTL_MS = 30_000;
let cache: { at: number; rows: StoredQuestion[] } | null = null;

function toStored(r: Row): StoredQuestion {
  return {
    id: r.id,
    bank: r.bank,
    kind: r.kind as BankKind,
    status: r.status as QuestionStatus,
    source: r.source as StoredQuestion["source"],
    level: r.level,
    difficulty: r.difficulty as QuestionDifficulty,
    topics: r.topics as QuestionTopic[],
    title: r.title,
    scenario: r.scenario,
    ...(r.code ? { code: r.code } : {}),
    prompt: r.prompt,
    choices: r.choices,
    takeaway: r.takeaway,
    ...(r.minutes ? { minutes: r.minutes } : {}),
    sort: r.sort,
    note: r.note,
    updatedAt: r.updatedAt.toISOString(),
  };
}

async function liveRows(): Promise<StoredQuestion[]> {
  if (!isDbConfigured()) return seedOnly();
  if (cache && Date.now() - cache.at < TTL_MS) return cache.rows;
  await ensureSeeded();
  const rows = await getDb()
    .select()
    .from(question)
    .where(inArray(question.status, ["published", "retired"]))
    .orderBy(asc(question.bank), asc(question.sort), asc(question.id));
  cache = { at: Date.now(), rows: rows.map(toStored) };
  return cache.rows;
}

const invalidate = () => {
  cache = null;
  examIndexListeners.forEach((f) => f());
};

/** Lets the exam-copy guard rebuild its index when questions change. */
const examIndexListeners = new Set<() => void>();
export const onQuestionsChanged = (f: () => void) => examIndexListeners.add(f);

/* ---------- Reads for learners ---------- */

/** Published questions of a practice bank, in order. Their answers are shown in the browser. */
export async function practiceQuestions(bank: string): Promise<Question[]> {
  const rows = await liveRows();
  return rows.filter((q) => q.kind === "practice" && q.bank === bank && q.status === "published").map(stripMeta);
}

/**
 * Practice questions for the daily challenge: the published pool to draw from, and a lookup that also
 * finds retired ones (a question retired after it was drawn counts as correct, like in exams).
 */
export async function practiceSnapshot() {
  const rows = (await liveRows()).filter((q) => q.kind === "practice");
  const byId = new Map(rows.map((q) => [q.id, q]));
  return {
    pool: () => rows.filter((q) => q.status === "published").map((q) => ({ ...stripMeta(q), bank: q.bank })),
    question: (id: string) => {
      const q = byId.get(id);
      return q && q.status === "published" ? stripMeta(q) : undefined;
    },
  };
}

/**
 * Server-only snapshot of the exam bank. Only published questions are drawn, graded or shown:
 * a retired question counts as correct in attempts that already hold it (see exam-store.ts),
 * so retiring a question with a wrong key can't cost anyone a pass.
 */
export async function examSnapshot() {
  const rows = (await liveRows()).filter((q) => q.kind === "exam");
  const published = rows.filter((q) => q.status === "published").map(stripMeta);
  const byId = new Map(published.map((q) => [q.id, q]));
  return {
    question: (id: string) => byId.get(id),
    pool: (level: string) => published.filter((q) => q.level === level),
    /** Published and retired, for the exam-copy guard: retired questions may come back. */
    guarded: () => rows.map(stripMeta),
  };
}

function stripMeta(q: StoredQuestion): Question {
  return {
    id: q.id,
    difficulty: q.difficulty,
    level: q.level,
    topics: q.topics,
    title: q.title,
    scenario: q.scenario,
    ...(q.code ? { code: q.code } : {}),
    prompt: q.prompt,
    choices: q.choices,
    takeaway: q.takeaway,
    ...(q.minutes ? { minutes: q.minutes } : {}),
  };
}

/* ---------- Validation ---------- */

export class QuestionError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

const str = (v: unknown, field: string, max: number, min = 1) => {
  const s = typeof v === "string" ? v.trim() : "";
  if (s.length < min) throw new QuestionError(`${field} is required.`);
  if (s.length > max) throw new QuestionError(`${field} is too long (max ${max} characters).`);
  return s;
};

export type QuestionInput = {
  level: string;
  difficulty: QuestionDifficulty;
  topics: QuestionTopic[];
  title: string;
  scenario: string;
  code: { lang: string; source: string } | null;
  prompt: string;
  choices: QuestionChoice[];
  takeaway: string;
  minutes: number | null;
};

/** Checks and cleans a question from the admin form or the generator. Throws QuestionError. */
export function validateQuestion(body: Record<string, unknown>): QuestionInput {
  const level = String(body.level ?? "");
  if (!levelSlugs.includes(level)) throw new QuestionError("Pick a level.");
  const difficulty = String(body.difficulty ?? "") as QuestionDifficulty;
  if (!difficulties.includes(difficulty)) throw new QuestionError("Pick a difficulty.");
  const topics = (Array.isArray(body.topics) ? body.topics : []).filter((t): t is QuestionTopic => topicList.includes(t as QuestionTopic));
  if (!topics.length) throw new QuestionError("Pick at least one topic.");
  const rawChoices = Array.isArray(body.choices) ? body.choices : [];
  if (rawChoices.length !== 4) throw new QuestionError("A question needs exactly 4 options.");
  const choices = rawChoices.map((c, i) => {
    const o = (c ?? {}) as Record<string, unknown>;
    return { label: str(o.label, `Option ${i + 1}`, 300), correct: o.correct === true, explanation: str(o.explanation, `Option ${i + 1} explanation`, 800) };
  });
  if (choices.filter((c) => c.correct).length !== 1) throw new QuestionError("Mark exactly one option as correct.");
  if (new Set(choices.map((c) => c.label.toLowerCase())).size !== 4) throw new QuestionError("The 4 options must be different.");
  const code = body.code as Record<string, unknown> | null | undefined;
  const codeSource = typeof code?.source === "string" ? code.source.replace(/\s+$/, "") : "";
  const minutes = Number(body.minutes);
  return {
    level,
    difficulty,
    topics: [...new Set(topics)].slice(0, 4),
    title: str(body.title, "Title", 160),
    scenario: str(body.scenario, "Scenario", 4000, 20),
    code: codeSource ? { lang: str(code?.lang || "text", "Code language", 20), source: codeSource.slice(0, 6000) } : null,
    prompt: str(body.prompt, "Question", 400),
    choices,
    takeaway: str(body.takeaway, "Takeaway", 600),
    minutes: Number.isInteger(minutes) && minutes > 0 && minutes <= 30 ? minutes : null,
  };
}

/* ---------- Admin ---------- */

export type BankSummary = {
  bank: string;
  published: number;
  drafts: number;
  retired: number;
  /** Share of published questions whose right answer is the longest option. */
  longestShare: number;
};

export type AdminFilter = { bank?: string; status?: string; q?: string };

export async function adminList(filter: AdminFilter): Promise<StoredQuestion[]> {
  await ensureSeeded();
  const where = [];
  if (filter.bank) where.push(eq(question.bank, filter.bank));
  if (filter.status && ["draft", "published", "retired"].includes(filter.status)) where.push(eq(question.status, filter.status));
  if (filter.q) {
    const term = `%${filter.q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
    where.push(sql`(${question.title} ilike ${term} or ${question.id} ilike ${term} or ${question.scenario} ilike ${term})`);
  }
  const rows = await getDb()
    .select()
    .from(question)
    .where(where.length ? and(...where) : undefined)
    .orderBy(sql`case ${question.status} when 'draft' then 0 when 'published' then 1 else 2 end`, asc(question.bank), asc(question.sort), asc(question.id))
    .limit(300);
  return rows.map(toStored);
}

export async function bankSummaries(): Promise<BankSummary[]> {
  await ensureSeeded();
  const rows = await getDb().select({ bank: question.bank, status: question.status, choices: question.choices }).from(question);
  const out = new Map<string, BankSummary & { longest: number }>();
  for (const r of rows) {
    const s = out.get(r.bank) ?? { bank: r.bank, published: 0, drafts: 0, retired: 0, longestShare: 0, longest: 0 };
    if (r.status === "published") {
      s.published++;
      if (isLongest(r.choices)) s.longest++;
    } else if (r.status === "draft") s.drafts++;
    else s.retired++;
    out.set(r.bank, s);
  }
  return [...out.values()].map(({ longest, ...s }) => ({ ...s, longestShare: s.published ? longest / s.published : 0 }));
}

/** Existing titles in a bank, so the generator doesn't repeat them. */
export async function bankTitles(bank: string): Promise<string[]> {
  await ensureSeeded();
  const rows = await getDb().select({ title: question.title }).from(question).where(eq(question.bank, bank));
  return rows.map((r) => r.title);
}

/** A few published questions from a bank to show the generator the house style. Server-only. */
export async function bankExamples(bank: string, n = 2): Promise<Question[]> {
  await ensureSeeded();
  const rows = await getDb()
    .select()
    .from(question)
    .where(and(eq(question.bank, bank), eq(question.status, "published")))
    .orderBy(sql`random()`)
    .limit(n);
  return rows.map((r) => stripMeta(toStored(r)));
}

/** Next free `${prefix}-NNN` ids. Ids are never reused, retired rows included. */
async function nextIds(tx: Db, prefix: string, count: number): Promise<string[]> {
  const rows = await tx.select({ id: question.id }).from(question).where(like(question.id, `${prefix}-%`));
  let max = 0;
  for (const { id } of rows) {
    const n = Number(id.slice(prefix.length + 1));
    if (Number.isInteger(n)) max = Math.max(max, n);
  }
  return Array.from({ length: count }, (_, i) => `${prefix}-${String(max + 1 + i).padStart(3, "0")}`);
}

type Db = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

/** Adds questions to a bank as drafts. Returns their new ids. */
export async function createDrafts(
  bankId: string,
  items: QuestionInput[],
  meta: { userId: string | null; source: "admin" | "ai"; note?: string },
): Promise<string[]> {
  const bank = getBank(bankId);
  if (!bank) throw new QuestionError("Unknown bank.");
  await ensureSeeded();
  return getDb().transaction(async (tx) => {
    // One writer per bank prefix at a time, so two admins can't claim the same id.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`question-ids:${bank.prefix}`}))`);
    const ids = await nextIds(tx, bank.prefix, items.length);
    const [{ maxSort }] = await tx
      .select({ maxSort: sql<number>`coalesce(max(${question.sort}), -1)` })
      .from(question)
      .where(eq(question.bank, bankId));
    await tx.insert(question).values(
      items.map((q, i) => ({
        id: ids[i],
        bank: bankId,
        kind: bank.kind,
        status: "draft",
        source: meta.source,
        ...q,
        // An exam bank serves exactly one level's exam.
        level: bank.kind === "exam" ? bank.level : q.level,
        sort: Number(maxSort) + 1 + i,
        note: meta.note ?? null,
        createdBy: meta.userId,
      })),
    );
    return ids;
  });
}

async function getRow(id: string): Promise<Row> {
  const [r] = await getDb().select().from(question).where(eq(question.id, id));
  if (!r) throw new QuestionError("Question not found.", 404);
  return r;
}

/** Saves an edit. The id, bank and kind never change. */
export async function updateQuestion(id: string, input: QuestionInput): Promise<void> {
  const r = await getRow(id);
  if (r.status === "published" && lengthTell(input.choices))
    throw new QuestionError("The right answer is much longer than the other options, which gives it away. Shorten it or lengthen the others before saving a live question.");
  const bank = getBank(r.bank);
  await getDb()
    .update(question)
    .set({ ...input, level: bank?.kind === "exam" ? bank.level : input.level, updatedAt: new Date() })
    .where(eq(question.id, id));
  invalidate();
}

/** Publishes, retires or returns a question to draft. */
export async function setStatus(id: string, status: QuestionStatus): Promise<void> {
  if (!["draft", "published", "retired"].includes(status)) throw new QuestionError("Unknown status.");
  const r = await getRow(id);
  if (status === "published") {
    if (lengthTell(r.choices))
      throw new QuestionError("The right answer is much longer than the other options, which gives it away. Edit the options before publishing.");
    // Keep the bank fair: a test-wise candidate shouldn't be able to guess by picking the longest option.
    const summary = (await bankSummaries()).find((s) => s.bank === r.bank);
    if (summary && isLongest(r.choices) && r.status !== "published") {
      const share = (summary.longestShare * summary.published + 1) / (summary.published + 1);
      if (summary.published >= 8 && share > LONGEST_SHARE_LIMIT)
        throw new QuestionError(
          `In this bank the right answer is already the longest option ${Math.round(summary.longestShare * 100)}% of the time. Make a wrong option the longest here before publishing.`,
        );
    }
  }
  if (r.status === "published" && status === "draft" && r.kind === "exam")
    throw new QuestionError("A live exam question may already be in attempts. Retire it instead of moving it back to draft.");
  await getDb()
    .update(question)
    .set({ status, updatedAt: new Date(), ...(status === "published" && !r.publishedAt ? { publishedAt: new Date() } : {}) })
    .where(eq(question.id, id));
  invalidate();
}

export async function adminGet(id: string): Promise<StoredQuestion> {
  return toStored(await getRow(id));
}
