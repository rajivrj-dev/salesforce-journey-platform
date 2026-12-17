"use client";

import Link from "next/link";
import { useAppRouter } from "@/lib/use-app-router";
import { Pending } from "@/components/spinner";
import { useState, type FormEvent } from "react";
import type { QuestionDifficulty, QuestionTopic } from "@/content/question-bank/types";
import type { BankSummary, StoredQuestion } from "@/lib/question-store";
import {
  difficulties,
  getBank,
  isLongest,
  lengthTell,
  levelSlugs,
  LONGEST_SHARE_LIMIT,
  questionBanks,
  topicList,
  type ChoiceInput,
} from "@/lib/question-banks";

type Props = {
  questions: StoredQuestion[];
  summaries: BankSummary[];
  filter: { bank?: string; status?: string; q?: string };
  /** Questions per attempt for levels that have an exam. */
  examSizes: Record<string, number>;
  generator: { enabled: boolean; model: string };
};

const input = "w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none";
const button = "rounded-full px-4 py-1.5 text-sm font-semibold transition disabled:opacity-50";
const primary = `${button} bg-brand-600 text-white hover:bg-brand-700`;
const secondary = `${button} border border-ink-200 bg-white text-ink-700 hover:border-brand-500`;

const statusStyle: Record<string, string> = {
  draft: "bg-amber-100 text-amber-900",
  published: "bg-emerald-100 text-emerald-900",
  retired: "bg-ink-100 text-ink-500",
};

async function send(url: string, method: string, body: unknown) {
  const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.message ?? `Request failed (${r.status}).`);
  return data;
}

export default function QuestionAdmin({ questions, summaries, filter, examSizes, generator }: Props) {
  const [creating, setCreating] = useState(false);
  return (
    <div className="space-y-8">
      <BankTable summaries={summaries} examSizes={examSizes} />
      <Generator enabled={generator.enabled} model={generator.model} defaultBank={filter.bank} />

      <section className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <form className="flex flex-1 flex-wrap items-end gap-2" action="/admin/questions">
            <label className="text-xs font-semibold text-ink-500">
              Bank
              <select name="bank" defaultValue={filter.bank ?? ""} className={`${input} mt-1 w-56`}>
                <option value="">All banks</option>
                {questionBanks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-ink-500">
              Status
              <select name="status" defaultValue={filter.status ?? ""} className={`${input} mt-1 w-36`}>
                <option value="">Any</option>
                <option value="draft">Drafts</option>
                <option value="published">Published</option>
                <option value="retired">Retired</option>
              </select>
            </label>
            <label className="flex-1 text-xs font-semibold text-ink-500">
              Search
              <input name="q" defaultValue={filter.q ?? ""} placeholder="Title, id or scenario text" className={`${input} mt-1`} />
            </label>
            <button className={secondary}>Filter</button>
          </form>
          <button type="button" className={primary} onClick={() => setCreating(true)}>
            New question
          </button>
        </div>

        {creating && <Editor onDone={() => setCreating(false)} defaultBank={filter.bank} />}

        <p className="text-sm text-ink-500">
          {questions.length} {questions.length === 1 ? "question" : "questions"}
          {questions.length === 300 && " (first 300: filter to see more)"}. Drafts first.
        </p>
        <ul className="space-y-3">
          {questions.map((q) => (
            <QuestionRow key={q.id} q={q} />
          ))}
        </ul>
      </section>
    </div>
  );
}

function BankTable({ summaries, examSizes }: { summaries: BankSummary[]; examSizes: Record<string, number> }) {
  const by = new Map(summaries.map((s) => [s.bank, s]));
  return (
    <section className="overflow-x-auto rounded-2xl border border-ink-100 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-500">
          <tr>
            <th className="px-4 py-2">Bank</th>
            <th className="px-3 py-2 text-right">Live</th>
            <th className="px-3 py-2 text-right">Drafts</th>
            <th className="px-3 py-2 text-right">Retired</th>
            <th className="px-3 py-2 text-right" title="How often the right answer is the longest option. About 25% is fair.">
              Right = longest
            </th>
            <th className="px-4 py-2">Exam</th>
          </tr>
        </thead>
        <tbody>
          {questionBanks.map((b) => {
            const s = by.get(b.id);
            const share = s?.longestShare ?? 0;
            const need = examSizes[b.level];
            return (
              <tr key={b.id} className="border-t border-ink-100">
                <td className="px-4 py-2">
                  <Link href={`/admin/questions?bank=${b.id}`} className="font-medium text-ink-900 hover:text-brand-700">
                    {b.title}
                  </Link>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{s?.published ?? 0}</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {s?.drafts ? (
                    <Link href={`/admin/questions?bank=${b.id}&status=draft`} className="font-semibold text-amber-700 hover:underline">
                      {s.drafts}
                    </Link>
                  ) : (
                    0
                  )}
                </td>
                <td className="px-3 py-2 text-right tabular-nums text-ink-500">{s?.retired ?? 0}</td>
                <td className={`px-3 py-2 text-right tabular-nums ${share > LONGEST_SHARE_LIMIT ? "font-semibold text-red-700" : ""}`}>
                  {s?.published ? `${Math.round(share * 100)}%` : "–"}
                </td>
                <td className="px-4 py-2 text-xs text-ink-500">
                  {b.kind === "practice"
                    ? "Practice (answers public)"
                    : need
                      ? (s?.published ?? 0) >= need
                        ? `Open, draws ${need}`
                        : `Needs ${need - (s?.published ?? 0)} more to open`
                      : `${s?.published ?? 0}/15 toward an exam`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function Generator({ enabled, model, defaultBank }: { enabled: boolean; model: string; defaultBank?: string }) {
  const router = useAppRouter();
  const [bank, setBank] = useState(defaultBank && getBank(defaultBank) ? defaultBank : "exam-architect-thinking");
  const info = getBank(bank)!;
  const [level, setLevel] = useState(info.level);
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>(info.difficulty);
  const [topics, setTopics] = useState<QuestionTopic[]>([]);
  const [count, setCount] = useState(4);
  const [focus, setFocus] = useState("");
  const [saving, setBusy] = useState(false);
  // Stays true until the refreshed page has rendered, not just until the request returns.
  const busy = saving || router.pending;
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  function pickBank(id: string) {
    setBank(id);
    const b = getBank(id)!;
    setLevel(b.level);
    setDifficulty(b.difficulty);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const { ids } = await send("/api/admin/questions/generate", "POST", { bank, level, difficulty, topics, count, focus });
      setMessage({ ok: true, text: `Drafted ${ids.length} ${ids.length === 1 ? "question" : "questions"} (${ids.join(", ")}). Review them below, then publish.` });
      router.push(`/admin/questions?bank=${bank}&status=draft`);
      router.refresh();
    } catch (err) {
      setMessage({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-brand-100 bg-gradient-to-br from-brand-50 to-white p-5">
      <h2 className="text-lg font-semibold text-ink-900">Generate scenarios with AI</h2>
      <p className="mt-1 text-sm text-ink-500">
        {model} drafts new questions in the site&apos;s format, matched to the bank&apos;s style and avoiding situations already in it. They arrive as drafts for you to check and publish.
      </p>
      {!enabled ? (
        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Not set up yet. Add an <code>ANTHROPIC_API_KEY</code> environment variable in Vercel (Project → Settings → Environment Variables), then redeploy.
        </p>
      ) : (
        <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold text-ink-500">
            Bank
            <select value={bank} onChange={(e) => pickBank(e.target.value)} className={`${input} mt-1`}>
              {questionBanks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-3 gap-2">
            <label className="text-xs font-semibold text-ink-500">
              Level
              <select value={level} onChange={(e) => setLevel(e.target.value)} className={`${input} mt-1`} disabled={info.kind === "exam"}>
                {levelSlugs.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-ink-500">
              Difficulty
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as QuestionDifficulty)} className={`${input} mt-1`}>
                {difficulties.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-ink-500">
              How many
              <input type="number" min={1} max={8} value={count} onChange={(e) => setCount(Number(e.target.value))} className={`${input} mt-1`} />
            </label>
          </div>
          <TopicPicker value={topics} onChange={setTopics} hint="Optional. Leave empty to let the generator pick topics for the level." />
          <label className="text-xs font-semibold text-ink-500">
            Focus (optional)
            <textarea
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
              maxLength={600}
              rows={3}
              placeholder="e.g. Agentforce guardrails failing under real customer data; Experience Cloud sharing for partner users"
              className={`${input} mt-1`}
            />
          </label>
          <div className="flex items-center gap-3 sm:col-span-2">
            <button className={primary} disabled={busy}>
              <Pending when={busy}>{busy ? "Generating… (up to 2 minutes)" : "Generate drafts"}</Pending>
            </button>
            {message && (
              <p role="status" className={`text-sm ${message.ok ? "text-emerald-700" : "text-red-700"}`}>
                {message.text}
              </p>
            )}
          </div>
        </form>
      )}
    </section>
  );
}

function TopicPicker({ value, onChange, hint }: { value: QuestionTopic[]; onChange: (t: QuestionTopic[]) => void; hint?: string }) {
  return (
    <fieldset className="text-xs font-semibold text-ink-500">
      <legend>Topics</legend>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {topicList.map((t) => {
          const on = value.includes(t);
          return (
            <button
              key={t}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter((x) => x !== t) : [...value, t])}
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${on ? "border-brand-600 bg-brand-600 text-white" : "border-ink-200 bg-white text-ink-700"}`}
            >
              {t}
            </button>
          );
        })}
      </div>
      {hint && <p className="mt-1 font-normal">{hint}</p>}
    </fieldset>
  );
}

function QuestionRow({ q }: { q: StoredQuestion }) {
  const router = useAppRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setBusy] = useState(false);
  // Stays true until the refreshed page has rendered, not just until the request returns.
  const busy = saving || router.pending;
  const [error, setError] = useState("");
  const tell = lengthTell(q.choices);
  const bank = getBank(q.bank);

  async function status(next: string) {
    setBusy(true);
    setError("");
    try {
      await send(`/api/admin/questions/${encodeURIComponent(q.id)}`, "PATCH", { status: next });
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="rounded-xl border border-ink-100 bg-white p-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <code className="text-ink-500">{q.id}</code>
        <span className={`rounded-full px-2 py-0.5 font-semibold ${statusStyle[q.status]}`}>{q.status}</span>
        {q.source === "ai" && <span className="rounded-full bg-brand-100 px-2 py-0.5 font-semibold text-brand-800">AI draft</span>}
        <span className="text-ink-500">{bank?.title ?? q.bank}</span>
        <span className="text-ink-500">
          · {q.difficulty} · {q.topics.join(", ")}
        </span>
        {tell && <span className="rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-800">Right answer is much longer</span>}
      </div>
      <button type="button" onClick={() => setOpen((o) => !o)} className="mt-1 text-left font-semibold text-ink-900 hover:text-brand-700" aria-expanded={open}>
        {q.title}
      </button>
      {open && !editing && <Preview q={q} />}
      {editing && <Editor q={q} onDone={() => setEditing(false)} />}
      {!editing && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className={secondary} onClick={() => (setEditing(true), setOpen(true))}>
            Edit
          </button>
          {q.status !== "published" && (
            <button type="button" className={primary} disabled={busy || tell} onClick={() => status("published")} title={tell ? "Edit the options first" : undefined}>
              {q.status === "retired" ? "Republish" : "Publish"}
            </button>
          )}
          {q.status !== "retired" && (
            <button
              type="button"
              className={secondary}
              disabled={busy}
              onClick={() => status("retired")}
              title={q.kind === "exam" && q.status === "published" ? "Removes it from exams. Attempts already holding it count it as correct." : undefined}
            >
              {q.status === "draft" ? "Reject" : "Retire"}
            </button>
          )}
          {q.status === "published" && q.kind === "practice" && (
            <button type="button" className={secondary} disabled={busy} onClick={() => status("draft")}>
              Back to draft
            </button>
          )}
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
        </div>
      )}
    </li>
  );
}

function Preview({ q }: { q: StoredQuestion }) {
  return (
    <div className="mt-3 space-y-3 text-sm text-ink-700">
      <p className="whitespace-pre-line">{q.scenario}</p>
      {q.code && (
        <pre className="overflow-x-auto rounded-lg bg-ink-900 p-3 text-xs text-ink-50">
          <code>{q.code.source}</code>
        </pre>
      )}
      <p className="font-semibold">{q.prompt}</p>
      <ol className="space-y-1.5">
        {q.choices.map((c, i) => (
          <li key={i} className={`rounded-lg border p-2 ${c.correct ? "border-emerald-400 bg-emerald-50" : "border-ink-100"}`}>
            <span className="font-medium">
              {String.fromCharCode(65 + i)}. {c.label}
            </span>
            <span className="ml-2 text-xs text-ink-500">({c.label.length} chars)</span>
            <span className="mt-0.5 block text-xs text-ink-500">{c.explanation}</span>
          </li>
        ))}
      </ol>
      <p>
        <span className="font-semibold">Takeaway:</span> {q.takeaway}
      </p>
      {q.note && <p className="text-xs text-ink-500">{q.note}</p>}
    </div>
  );
}

type Draft = {
  bank: string;
  level: string;
  difficulty: QuestionDifficulty;
  topics: QuestionTopic[];
  title: string;
  scenario: string;
  codeLang: string;
  codeSource: string;
  prompt: string;
  choices: ChoiceInput[];
  takeaway: string;
  minutes: string;
};

function toDraft(q?: StoredQuestion, defaultBank?: string): Draft {
  const bank = getBank(q?.bank ?? defaultBank ?? "") ?? questionBanks[0];
  return {
    bank: bank.id,
    level: q?.level ?? bank.level,
    difficulty: q?.difficulty ?? bank.difficulty,
    topics: q?.topics ?? [],
    title: q?.title ?? "",
    scenario: q?.scenario ?? "",
    codeLang: q?.code?.lang ?? "apex",
    codeSource: q?.code?.source ?? "",
    prompt: q?.prompt ?? "",
    choices: q?.choices.map((c) => ({ ...c })) ?? Array.from({ length: 4 }, (_, i) => ({ label: "", correct: i === 0, explanation: "" })),
    takeaway: q?.takeaway ?? "",
    minutes: q?.minutes ? String(q.minutes) : "",
  };
}

function Editor({ q, onDone, defaultBank }: { q?: StoredQuestion; onDone: () => void; defaultBank?: string }) {
  const router = useAppRouter();
  const [d, setD] = useState<Draft>(() => toDraft(q, defaultBank));
  const [saving, setBusy] = useState(false);
  // Stays true until the refreshed page has rendered, not just until the request returns.
  const busy = saving || router.pending;
  const [error, setError] = useState("");
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const setChoice = (i: number, patch: Partial<ChoiceInput>) =>
    setD((x) => ({
      ...x,
      choices: x.choices.map((c, j) => (patch.correct ? { ...c, correct: i === j } : j === i ? { ...c, ...patch } : c)),
    }));
  const tell = lengthTell(d.choices);
  const longest = isLongest(d.choices);
  const isExamBank = getBank(d.bank)?.kind === "exam";

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const question = {
      level: d.level,
      difficulty: d.difficulty,
      topics: d.topics,
      title: d.title,
      scenario: d.scenario,
      code: d.codeSource.trim() ? { lang: d.codeLang, source: d.codeSource } : null,
      prompt: d.prompt,
      choices: d.choices,
      takeaway: d.takeaway,
      minutes: d.minutes ? Number(d.minutes) : null,
    };
    try {
      if (q) await send(`/api/admin/questions/${encodeURIComponent(q.id)}`, "PATCH", { question });
      else await send("/api/admin/questions", "POST", { bank: d.bank, ...question });
      onDone();
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="mt-3 space-y-3 rounded-xl border border-brand-100 bg-brand-50/40 p-4">
      {q?.status === "published" && q.kind === "exam" && (
        <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
          This exam question is live. Edits also change how past attempts are reviewed. To replace it with a different question, retire it and add a new one instead.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-4">
        <label className="text-xs font-semibold text-ink-500 sm:col-span-2">
          Bank
          <select
            value={d.bank}
            onChange={(e) => {
              const b = getBank(e.target.value)!;
              setD((x) => ({ ...x, bank: b.id, level: b.level, difficulty: b.difficulty }));
            }}
            disabled={Boolean(q)} className={`${input} mt-1`}>
            {questionBanks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-ink-500">
          Level
          <select value={d.level} onChange={(e) => set("level", e.target.value)} className={`${input} mt-1`} disabled={isExamBank}>
            {levelSlugs.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-ink-500">
          Difficulty
          <select value={d.difficulty} onChange={(e) => set("difficulty", e.target.value as QuestionDifficulty)} className={`${input} mt-1`}>
            {difficulties.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      <TopicPicker value={d.topics} onChange={(t) => set("topics", t)} />
      <label className="block text-xs font-semibold text-ink-500">
        Title
        <input value={d.title} onChange={(e) => set("title", e.target.value)} maxLength={160} className={`${input} mt-1`} required />
      </label>
      <label className="block text-xs font-semibold text-ink-500">
        Scenario (blank line between paragraphs; `code` and **bold** work)
        <textarea value={d.scenario} onChange={(e) => set("scenario", e.target.value)} rows={4} maxLength={4000} className={`${input} mt-1`} required />
      </label>
      <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
        <label className="text-xs font-semibold text-ink-500">
          Evidence language
          <input value={d.codeLang} onChange={(e) => set("codeLang", e.target.value)} maxLength={20} className={`${input} mt-1`} />
        </label>
        <label className="text-xs font-semibold text-ink-500">
          Evidence: code or log (optional)
          <textarea value={d.codeSource} onChange={(e) => set("codeSource", e.target.value)} rows={3} className={`${input} mt-1 font-mono text-xs`} />
        </label>
      </div>
      <label className="block text-xs font-semibold text-ink-500">
        Question
        <input value={d.prompt} onChange={(e) => set("prompt", e.target.value)} maxLength={400} className={`${input} mt-1`} required />
      </label>
      <fieldset className="space-y-2">
        <legend className="text-xs font-semibold text-ink-500">Options: mark the one right answer</legend>
        {d.choices.map((c, i) => (
          <div key={i} className="grid gap-2 rounded-lg border border-ink-100 bg-white p-2 sm:grid-cols-[auto_1fr_1fr]">
            <label className="flex items-center gap-1 text-xs font-semibold">
              <input type="radio" name={`correct-${q?.id ?? "new"}`} checked={c.correct} onChange={() => setChoice(i, { correct: true })} />
              {String.fromCharCode(65 + i)}
            </label>
            <input value={c.label} onChange={(e) => setChoice(i, { label: e.target.value })} placeholder="Option" maxLength={300} className={input} required />
            <input value={c.explanation} onChange={(e) => setChoice(i, { explanation: e.target.value })} placeholder="Why it's right or wrong" maxLength={800} className={input} required />
          </div>
        ))}
        {tell ? (
          <p className="text-xs font-semibold text-red-700">The right answer is much longer than every other option, which gives it away. A question like this can&apos;t be published.</p>
        ) : longest ? (
          <p className="text-xs text-amber-700">The right answer is the longest option. That&apos;s fine sometimes, but aim for about a quarter of a bank.</p>
        ) : null}
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
        <label className="text-xs font-semibold text-ink-500">
          Takeaway
          <input value={d.takeaway} onChange={(e) => set("takeaway", e.target.value)} maxLength={600} className={`${input} mt-1`} required />
        </label>
        <label className="text-xs font-semibold text-ink-500">
          Minutes (optional)
          <input type="number" min={1} max={30} value={d.minutes} onChange={(e) => set("minutes", e.target.value)} className={`${input} mt-1`} />
        </label>
      </div>
      <div className="flex items-center gap-2">
        <button className={primary} disabled={busy}>
          <Pending when={busy}>{busy ? "Saving…" : q ? "Save changes" : "Add as draft"}</Pending>
        </button>
        <button type="button" className={secondary} onClick={onDone}>
          Cancel
        </button>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
