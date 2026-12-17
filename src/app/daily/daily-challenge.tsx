"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { CodeBlock, RichText } from "@/components/exams/rich-text";
import { Flame, WeekDots } from "@/components/completion-moment";
import { Snowflake } from "@/components/engagement/icons";
import { useProgress } from "@/components/progress-provider";
import { DAILY_MINUTES, FREEZE_EVERY_DAILIES, MAX_FREEZES } from "@/lib/engagement-rules";
import { XP } from "@/lib/gamification";
import { Countdown } from "@/components/engagement/countdown";
import { ReminderPrompt } from "@/components/engagement/reminder-prompt";

type Question = {
  id: string;
  difficulty: string;
  topics: string[];
  title: string;
  scenario: string;
  code?: { lang: string; source: string };
  prompt: string;
  choices: string[];
};

type Result = {
  score: number;
  total: number;
  leagueXp: number;
  review: { picked: number | null; correct: number; explanations: string[]; takeaway: string }[];
};

type View = { day: string; nextAt: string; questions: Question[]; result: Result | null; freezeEarned?: boolean };

const letter = (i: number) => String.fromCharCode(65 + i);
const storeKey = (day: string) => `sfj-daily-${day}`;

function readSaved(day: string, n: number): (number | null)[] {
  try {
    const v = JSON.parse(localStorage.getItem(storeKey(day)) ?? "null");
    if (Array.isArray(v) && v.length === n) return v;
  } catch {
    /* ignore */
  }
  return Array(n).fill(null);
}

export default function DailyChallenge() {
  const p = useProgress();
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!p.loaded) return;
    if (!p.signedIn) return;
    fetch("/api/daily")
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.message ?? "Couldn't load today's challenge.");
        setView(body);
      })
      .catch((e: Error) => setError(e.message));
  }, [p.loaded, p.signedIn]);

  if (p.loaded && !p.signedIn)
    return (
      <p className="text-ink-500">
        <Link href="/login?next=/daily" className="font-semibold text-brand-700 hover:underline">
          Sign in
        </Link>{" "}
        to take the daily challenge.
      </p>
    );
  if (error) return <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>;
  if (!view) return <DailySkeleton />;
  if (!view.questions.length) return <p className="text-ink-500">There&apos;s no challenge today. Check back tomorrow.</p>;
  if (view.result) return <Results view={view} result={view.result} />;
  return <Runner view={view} onGraded={setView} />;
}

function DailySkeleton() {
  return (
    <div role="status" aria-label="Loading today's challenge" className="mx-auto max-w-3xl space-y-4">
      <div className="h-28 animate-pulse rounded-3xl bg-ink-50" />
      <div className="h-72 animate-pulse rounded-2xl bg-ink-50" />
    </div>
  );
}

function Runner({ view, onGraded }: { view: View; onGraded: (v: View) => void }) {
  const p = useProgress();
  const n = view.questions.length;
  const [answers, setAnswers] = useState<(number | null)[]>(() => readSaved(view.day, n));
  const [current, setCurrent] = useState(() => Math.max(0, Math.min(n - 1, readSaved(view.day, n).findIndex((a) => a === null))));
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const started = useRef<number | null>(null);
  const submitted = useRef(false);

  useEffect(() => {
    localStorage.setItem(storeKey(view.day), JSON.stringify(answers));
  }, [view.day, answers]);

  useEffect(() => {
    started.current ??= Date.now();
    const t = setInterval(() => setElapsed(Date.now() - (started.current ?? Date.now())), 500);
    return () => clearInterval(t);
  }, []);

  const submit = useCallback(async () => {
    if (submitted.current) return;
    submitted.current = true;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch("/api/daily", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ day: view.day, answers }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.message ?? "Submit failed");
      localStorage.removeItem(storeKey(view.day));
      window.scrollTo({ top: 0 });
      onGraded(body);
      void p.refresh(); // XP, streak and freezes changed on the server
    } catch (e) {
      submitted.current = false;
      setSubmitting(false);
      setSubmitError((e as Error).message || "Couldn't submit. Check your connection and try again.");
    }
  }, [answers, view.day, onGraded, p]);

  const q = view.questions[current];
  const answered = answers.filter((a) => a !== null).length;
  const limit = DAILY_MINUTES * 60_000;
  const left = Math.max(0, limit - elapsed);
  const over = elapsed > limit;
  const mm = Math.floor((over ? elapsed - limit : left) / 60000);
  const ss = Math.floor(((over ? elapsed - limit : left) % 60000) / 1000);

  const pick = (i: number) => {
    setAnswers((a) => a.map((v, j) => (j === current ? i : v)));
    // Move on after a beat, like flipping a card.
    if (current < n - 1) setTimeout(() => setCurrent((c) => (c === current ? c + 1 : c)), 350);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-ink-900 via-ink-900 to-brand-700 p-6 text-white">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">Daily challenge · {formatDay(view.day)}</p>
            <h1 className="mt-1 font-display text-2xl font-semibold sm:text-3xl">Five calls. Five minutes.</h1>
            <p className="mt-1 text-sm text-ink-200">
              Same questions for everyone today. Finish to keep your streak and earn league XP.
            </p>
          </div>
          <div className="text-right">
            <p
              className={`rounded-full px-4 py-1.5 font-mono text-lg font-semibold tabular-nums ${over ? "bg-amber-400/20 text-amber-200" : "bg-white/10"}`}
              aria-label={over ? "Over the suggested time" : "Suggested time left"}
            >
              {over ? "+" : ""}
              {String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}
            </p>
            <p className="mt-1 flex items-center justify-end gap-1.5 text-xs text-ink-200">
              <Flame lit={p.streak.current > 0} /> {p.streak.current}-day streak
            </p>
          </div>
        </div>
        <div className="mt-5 flex gap-1.5" aria-label={`${answered} of ${n} answered`}>
          {view.questions.map((qq, i) => (
            <button
              key={qq.id}
              onClick={() => setCurrent(i)}
              aria-label={`Question ${i + 1}${answers[i] !== null ? ", answered" : ""}`}
              aria-current={i === current}
              className={`h-2 flex-1 rounded-full transition-all duration-300 ${
                i === current ? "bg-gold-400" : answers[i] !== null ? "bg-white/80" : "bg-white/20 hover:bg-white/40"
              }`}
            />
          ))}
        </div>
      </header>

      <article key={q.id} className="daily-card space-y-5 rounded-2xl border border-ink-100 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
          Question {current + 1} of {n} · {q.difficulty} · {q.topics.join(" · ")}
        </p>
        <h2 className="font-display text-xl font-semibold text-ink-900">{q.title}</h2>
        <RichText text={q.scenario} className="text-ink-700" />
        {q.code && <CodeBlock code={q.code} />}
        <p className="font-semibold text-ink-900">{q.prompt}</p>
        <div role="radiogroup" aria-label="Choices" className="space-y-2">
          {q.choices.map((c, i) => {
            const picked = answers[current] === i;
            return (
              <button
                key={i}
                role="radio"
                aria-checked={picked}
                onClick={() => pick(i)}
                className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${
                  picked ? "border-brand-600 bg-brand-50 text-ink-900 ring-1 ring-brand-600" : "border-ink-100 text-ink-700 hover:-translate-y-0.5 hover:border-brand-200"
                }`}
              >
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full font-mono text-xs ${picked ? "bg-brand-600 text-white" : "bg-ink-50 text-ink-500"}`}>
                  {letter(i)}
                </span>
                <span className="pt-0.5">{c}</span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 pt-4">
          <button
            onClick={() => setCurrent((c) => Math.max(0, c - 1))}
            disabled={current === 0}
            className="rounded-full border border-ink-200 px-4 py-2 text-sm disabled:opacity-40"
          >
            ← Previous
          </button>
          {current < n - 1 ? (
            <button onClick={() => setCurrent((c) => c + 1)} className="rounded-full bg-ink-900 px-4 py-2 text-sm font-semibold text-white">
              Next →
            </button>
          ) : (
            <button
              onClick={submit}
              disabled={submitting || answered === 0}
              aria-busy={submitting}
              className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {submitting && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />}
              {submitting ? "Grading…" : answered < n ? `Submit (${n - answered} unanswered)` : "Submit answers"}
            </button>
          )}
        </div>
        {submitError && (
          <p role="alert" className="text-sm text-red-600">
            {submitError}
          </p>
        )}
      </article>
      <p className="text-center text-xs text-ink-500">Your first submit is final. Answers are saved in this browser until then.</p>
    </div>
  );
}

function Results({ view, result }: { view: View; result: Result }) {
  const p = useProgress();
  const perfect = result.score === result.total;
  const ratio = result.score / result.total;
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-ink-900 via-ink-900 to-brand-700 p-6 text-white sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">Daily challenge · {formatDay(view.day)}</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-6">
          <div>
            <h1 className="font-display text-3xl font-semibold sm:text-4xl">
              {perfect ? "Flawless." : ratio >= 0.6 ? "Solid calls." : "Streak kept. Lessons learned."}
            </h1>
            <p className="mt-2 text-ink-200">
              <span className="font-display text-5xl font-semibold tabular-nums text-white">{result.score}</span>
              <span className="text-2xl text-ink-200">/{result.total}</span> correct
            </p>
          </div>
          <ul className="grid grid-cols-3 gap-3 text-center text-sm">
            <li className="daily-pop rounded-2xl bg-white/10 px-4 py-3" style={{ animationDelay: "0.1s" }}>
              <p className="font-display text-2xl font-semibold text-gold-400">+{XP.daily}</p>
              <p className="text-xs text-ink-200">XP</p>
            </li>
            <li className="daily-pop rounded-2xl bg-white/10 px-4 py-3" style={{ animationDelay: "0.25s" }}>
              <p className="font-display text-2xl font-semibold text-sky-300">+{result.leagueXp}</p>
              <p className="text-xs text-ink-200">league XP</p>
            </li>
            <li className="daily-pop rounded-2xl bg-white/10 px-4 py-3" style={{ animationDelay: "0.4s" }}>
              <p className="flex items-center justify-center gap-1 font-display text-2xl font-semibold">
                <Flame lit={p.streak.current > 0} /> {p.streak.current}
              </p>
              <p className="text-xs text-ink-200">day streak</p>
            </li>
          </ul>
        </div>
        <div className="mt-6 max-w-sm">
          <WeekDots week={p.streak.week} frozen={p.streak.frozenWeek} />
        </div>
        {view.freezeEarned && (
          <p className="daily-pop mt-5 inline-flex items-center gap-2 rounded-full bg-sky-400/20 px-4 py-2 text-sm font-semibold text-sky-100">
            <Snowflake /> You earned a streak freeze. It covers a missed day automatically.
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href="/leagues" className="rounded-full bg-gold-400 px-5 py-2.5 text-sm font-semibold text-ink-900 transition hover:-translate-y-0.5">
            See your league →
          </Link>
          <p className="text-sm text-ink-200">
            Next challenge in <Countdown to={view.nextAt} />
          </p>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-sky-100 bg-sky-50/60 p-5">
          <p className="flex items-center gap-2 font-semibold text-ink-900">
            <Snowflake className="h-4 w-4 text-sky-600" /> Streak freezes: {p.freezes ?? 0} of {MAX_FREEZES}
          </p>
          <p className="mt-1 text-sm text-ink-500">
            A freeze covers a day you miss, so one busy day doesn&apos;t reset your streak. Every {FREEZE_EVERY_DAILIES} daily challenges earns
            another.
          </p>
        </div>
        <ReminderPrompt />
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-ink-900">Review</h2>
        {view.questions.map((q, i) => {
          const r = result.review[i];
          const right = r.picked === r.correct;
          return (
            <article key={q.id} className="space-y-3 rounded-2xl border border-ink-100 bg-white p-5 shadow-sm">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
                <span className={`rounded-full px-2 py-0.5 ${right ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                  {right ? "Correct" : r.picked === null ? "Skipped" : "Missed"}
                </span>
                <span className="text-ink-500">{q.topics.join(" · ")}</span>
              </p>
              <h3 className="font-display text-lg font-semibold text-ink-900">{q.title}</h3>
              <details className="text-sm text-ink-700">
                <summary className="cursor-pointer text-ink-500">Show the scenario</summary>
                <div className="mt-2 space-y-3">
                  <RichText text={q.scenario} />
                  {q.code && <CodeBlock code={q.code} />}
                </div>
              </details>
              <p className="font-semibold text-ink-900">{q.prompt}</p>
              <ul className="space-y-2">
                {q.choices.map((c, j) => {
                  const isRight = j === r.correct;
                  const isPick = j === r.picked;
                  if (!isRight && !isPick) return null;
                  return (
                    <li
                      key={j}
                      className={`rounded-xl border px-4 py-3 text-sm ${isRight ? "border-emerald-200 bg-emerald-50/60" : "border-red-200 bg-red-50/60"}`}
                    >
                      <p className="font-medium text-ink-900">
                        {letter(j)}. {c} {isPick && <span className="text-xs text-ink-500">(your pick)</span>}
                      </p>
                      {r.explanations[j] && <p className="mt-1 text-ink-700">{r.explanations[j]}</p>}
                    </li>
                  );
                })}
              </ul>
              {r.takeaway && <p className="rounded-xl bg-gold-100/60 px-4 py-3 text-sm text-ink-700">💡 {r.takeaway}</p>}
            </article>
          );
        })}
      </section>
    </div>
  );
}

function formatDay(day: string) {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}
