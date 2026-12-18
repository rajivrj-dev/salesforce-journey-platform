import "server-only";
import { and, desc, eq, like, lt, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { levels } from "@/content/registry";
import { createEntry, getAutoPublish, type AutoPublish } from "@/lib/content-store";
import { generateError, generateIncident, generateReleaseChanges } from "@/lib/content-generator";
import { ContentError } from "@/lib/content-kinds";
import { examRules } from "@/lib/exam-rules";
import { questionBanks } from "@/lib/question-banks";
import { GENERATOR_MODEL, generateQuestions, isGeneratorConfigured } from "@/lib/question-generator";
import { createDrafts, QuestionError, setStatus } from "@/lib/question-store";

/**
 * The daily content job (Vercel Cron, see vercel.json, or "Run now" on /admin/content).
 * Each UTC day it adds:
 * - 3 practice questions to one practice bank (the banks take turns),
 * - 1 exam question to one level's exam bank (levels take turns),
 * - 1 incident (alternating real public events, researched with web search, and illustrative GlobalMart ones),
 * - 1 Error Encyclopedia entry,
 * - on Mondays, new release deadlines, highlights and certification news from official Salesforce sources.
 *
 * What goes live on its own follows the admin setting (content-store.ts, getAutoPublish):
 * "practice" (the default Rajiv chose) publishes practice questions, illustrative incidents and errors;
 * exam questions, real incidents and release changes always wait for review unless it's "all".
 */

const PRACTICE_PER_DAY = 3;
const TASK_TIMEOUT_MS = 270_000;

export type DailyResult = { day: string; ran: boolean; policy?: AutoPublish; items: { task: string; ok: boolean; detail: string }[] };

const dayNumber = (day: string) => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);

const RUNNING = "running";

/**
 * Claims the day so two cron calls can't both run it. Returns false when it already ran or is running.
 * A claim still "running" after 10 minutes is from a run that died (the function limit is 5), so it can be taken over.
 */
async function claim(day: string): Promise<boolean> {
  const key = `daily_content:${day}`;
  const rows = await getDb().insert(schema.appSetting).values({ key, value: RUNNING }).onConflictDoNothing().returning({ key: schema.appSetting.key });
  if (rows.length) return true;
  const stale = await getDb()
    .update(schema.appSetting)
    .set({ updatedAt: new Date() })
    .where(and(eq(schema.appSetting.key, key), eq(schema.appSetting.value, RUNNING), lt(schema.appSetting.updatedAt, sql`now() - interval '10 minutes'`)))
    .returning({ key: schema.appSetting.key });
  return stale.length > 0;
}

async function record(day: string, result: DailyResult) {
  const value = JSON.stringify(result.items).slice(0, 4000);
  await getDb()
    .insert(schema.appSetting)
    .values({ key: `daily_content:${day}`, value })
    .onConflictDoUpdate({ target: schema.appSetting.key, set: { value, updatedAt: new Date() } });
}

/** The last few runs, newest first, for the admin page. */
export async function recentRuns(n = 7): Promise<{ day: string; items: DailyResult["items"] | null; updatedAt: string }[]> {
  const rows = await getDb()
    .select()
    .from(schema.appSetting)
    .where(like(schema.appSetting.key, "daily_content:%"))
    .orderBy(desc(schema.appSetting.key))
    .limit(n);
  return rows.map((r) => {
    let items: DailyResult["items"] | null = null;
    try {
      const v = JSON.parse(r.value);
      if (Array.isArray(v)) items = v;
    } catch {}
    return { day: r.key.slice("daily_content:".length), items, updatedAt: r.updatedAt.toISOString() };
  });
}

/** Throws if the run's time is up, so a late task never saves after its result was recorded. */
function stillOn(signal: AbortSignal) {
  if (signal.aborted) throw new ContentError("Timed out before saving.");
}

async function addQuestions(bankId: string, count: number, publish: boolean, note: string, signal: AbortSignal) {
  const drafts = await generateQuestions({ bank: bankId, count, signal });
  stillOn(signal);
  const ids = await createDrafts(bankId, drafts, { userId: null, source: "ai", note });
  let live = 0;
  if (publish) {
    for (const id of ids) {
      try {
        await setStatus(id, "published");
        live++;
      } catch (e) {
        if (!(e instanceof QuestionError)) throw e; // e.g. the answer-length check: leave it as a draft for review
      }
    }
  }
  return `${ids.length} added to ${bankId}${publish ? `, ${live} published` : " as drafts"}`;
}

export async function runDailyContent(opts: { force?: boolean; now?: Date } = {}): Promise<DailyResult> {
  const now = opts.now ?? new Date();
  const day = now.toISOString().slice(0, 10);
  if (!isGeneratorConfigured()) return { day, ran: false, items: [{ task: "setup", ok: false, detail: "ANTHROPIC_API_KEY isn't set." }] };
  if (!(await claim(day)) && !opts.force) return { day, ran: false, items: [{ task: "already ran", ok: true, detail: `The job already ran for ${day}.` }] };

  try {
    return await run(day, now);
  } catch (e) {
    console.error("[daily-content] run failed", e);
    const result: DailyResult = { day, ran: false, items: [{ task: "run", ok: false, detail: "The run failed before finishing (see the server logs). It can be run again." }] };
    await getDb()
      .delete(schema.appSetting)
      .where(and(eq(schema.appSetting.key, `daily_content:${day}`), eq(schema.appSetting.value, RUNNING)))
      .catch(() => {});
    return result;
  }
}

async function run(day: string, now: Date): Promise<DailyResult> {
  // One signal for the whole run: when the time is up, unfinished tasks stop and save nothing.
  const abort = new AbortController();
  const signal = abort.signal;
  const policy = await getAutoPublish();
  const n = dayNumber(day);
  const note = `Daily job, ${GENERATOR_MODEL}, ${day}`;
  const practice = questionBanks.filter((b) => b.kind === "practice");
  const practiceBank = practice[n % practice.length];
  // Exam questions go to levels with an exam, plus the levels whose exam is still filling up.
  const examBanks = questionBanks.filter((b) => b.kind === "exam" && levels.some((l) => l.slug === b.level));
  const examBank = examBanks[n % examBanks.length];
  const realIncident = n % 2 === 0;

  const tasks: { task: string; run: () => Promise<string> }[] = [
    { task: "practice questions", run: () => addQuestions(practiceBank.id, PRACTICE_PER_DAY, policy !== "review", note, signal) },
    {
      task: "exam question",
      run: () => addQuestions(examBank.id, 1, policy === "all", `${note}${examRules[examBank.level] ? "" : " (exam not switched on yet)"}`, signal),
    },
    {
      task: realIncident ? "real incident" : "illustrative incident",
      run: async () => {
        const input = await generateIncident(realIncident, signal);
        stillOn(signal);
        const publish = policy === "all" || (policy === "practice" && !realIncident);
        const slug = await createEntry("incident", input, { userId: null, source: "ai", note, status: publish ? "published" : "draft" });
        return `${input.title} (/incidents/${slug})${publish ? " published" : " saved as a draft"}`;
      },
    },
    {
      task: "error entry",
      run: async () => {
        const input = await generateError(signal);
        stillOn(signal);
        const publish = policy !== "review";
        const slug = await createEntry("error", input, { userId: null, source: "ai", note, status: publish ? "published" : "draft" });
        return `${input.title} (/errors/${slug})${publish ? " published" : " saved as a draft"}`;
      },
    },
  ];
  if (now.getUTCDay() === 1) {
    tasks.push({
      task: "release check",
      run: async () => {
        const items = await generateReleaseChanges(day, signal);
        stillOn(signal);
        const publish = policy === "all";
        for (const { kind, input } of items) await createEntry(kind, input, { userId: null, source: "ai", note, status: publish ? "published" : "draft" });
        return items.length ? `${items.length} new release items${publish ? " published" : " saved as drafts"}: ${items.map((i) => i.input.title).join("; ")}` : "Nothing new on the official sources.";
      },
    });
  }

  // Finish inside the function's 300 s limit even if one task hangs: it's reported as timed out.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      abort.abort();
      reject(new ContentError("Timed out before saving; it will try again tomorrow."));
    }, TASK_TIMEOUT_MS);
  });
  timeout.catch(() => {});
  const settled = await Promise.allSettled(tasks.map((t) => Promise.race([t.run(), timeout])));
  clearTimeout(timer);
  abort.abort(); // anything still running after the results are recorded must not save
  const items = settled.map((s, i) => ({
    task: tasks[i].task,
    ok: s.status === "fulfilled",
    detail:
      s.status === "fulfilled"
        ? s.value
        : s.reason instanceof ContentError || s.reason instanceof QuestionError
          ? s.reason.message
          : (console.error(`[daily-content] ${tasks[i].task}`, s.reason), "Unexpected error (see the server logs)."),
  }));
  const result = { day, ran: true, policy, items };
  await record(day, result);
  return result;
}
