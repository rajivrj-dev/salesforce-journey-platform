"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { levels } from "@/content/registry";
import { useProgress } from "@/components/progress-provider";
import { XP } from "@/lib/gamification";
import { CodeBlock, RichText } from "@/components/exams/rich-text";
import { LogoLoader } from "@/components/logo-loader";
import { Pending } from "@/components/spinner";
import { exitFullscreen, extendedDisplay, fullscreenSupported, useProctor, type ProctorReply } from "@/components/proctor/use-proctor";
import { ProctorRulesList } from "@/components/proctor/rules-list";
import { MAX_STRIKES, TERMINATED_COOLDOWN_HOURS, type ProctorState } from "@/lib/proctor-rules";

type PublicQuestion = {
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
  pct: number;
  passed: boolean;
  late: boolean;
  submittedAt: string;
  topics: { topic: string; correct: number; total: number }[];
  review: { id: string; picked: number | null; correct: number | null; explanations: string[]; takeaway: string }[];
  /** Answers are held back while a retake of this level is in progress. */
  reviewHidden?: boolean;
};

type Attempt = {
  id: string;
  level: string;
  startedAt: string;
  expiresAt: string;
  serverNow: string;
  passPct: number;
  questions: PublicQuestion[];
  result: Result | null;
  proctor: (ProctorState & { review: "cleared" | "voided" | "excused" | null }) | null;
  candidate?: string;
  /** Server clock minus device clock, measured when loaded, so a wrong device clock can't stretch the timer. */
  offsetMs?: number;
};

const letter = (i: number) => String.fromCharCode(65 + i);
const storeKey = (id: string) => `sfj-exam-${id}`;

function readSaved(id: string, n: number): { answers: (number | null)[]; flags: boolean[] } {
  try {
    const v = JSON.parse(localStorage.getItem(storeKey(id)) ?? "null");
    if (v && Array.isArray(v.answers) && v.answers.length === n) return v;
  } catch {
    /* ignore */
  }
  return { answers: Array(n).fill(null), flags: Array(n).fill(false) };
}

export default function AttemptRunner() {
  const id = useSearchParams().get("id") ?? "";
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [proctor, setProctor] = useState<ProctorReply | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const { refresh } = useProgress();

  const load = useCallback(
    () =>
      fetch(`/api/exams/attempts/${encodeURIComponent(id)}`)
        .then(async (r) => {
          const body = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(body.message ?? "Couldn't load this attempt.");
          setAttempt({ ...body, offsetMs: new Date(body.serverNow).getTime() - Date.now() });
        })
        .catch((e: Error) => setError(e.message)),
    [id],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const running = Boolean(attempt && !attempt.result && attempt.questions.length);
  const stopRef = useRef<() => void>(() => {});
  const onReply = useCallback(
    (r: ProctorReply) => {
      setProctor(r);
      // The server ended the attempt: show the result.
      if (r.ended) {
        stopRef.current();
        exitFullscreen();
        localStorage.removeItem(storeKey(id));
        void load();
      }
    },
    [id, load],
  );
  const watch = useProctor({ endpoint: `/api/exams/attempts/${encodeURIComponent(id)}/proctor`, active: running, rootRef, onReply });
  useEffect(() => {
    stopRef.current = watch.stop;
  });

  // A pass is recorded on the server: pull the new XP, rank and badges into the header.
  const graded = useCallback(
    (a: Attempt) => {
      // Closing full screen after grading must not count as leaving.
      stopRef.current();
      exitFullscreen();
      setAttempt(a);
      if (a.result?.passed) void refresh();
    },
    [refresh],
  );

  async function begin() {
    // Full screen needs the click itself, so request it before any network wait.
    if (!(await watch.enterFullscreen())) {
      setError("Your browser refused full screen. Allow it and try again, or use another browser.");
      return;
    }
    const res = await fetch(`/api/exams/attempts/${encodeURIComponent(id)}/begin`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        detail: {
          screen: `${window.screen.width}x${window.screen.height}`,
          viewport: `${window.innerWidth}x${window.innerHeight}`,
          extended: extendedDisplay(),
          touch: navigator.maxTouchPoints > 0,
        },
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      exitFullscreen();
      setError(body.message ?? "Couldn't start the proctored session.");
      return;
    }
    setError(null);
    if (body.result) exitFullscreen();
    if (body.proctor) setProctor({ ...body.proctor, ended: Boolean(body.result) });
    setAttempt({ ...body, offsetMs: new Date(body.serverNow).getTime() - Date.now() });
  }

  let content;
  if (error && !attempt)
    content = (
      <div className="space-y-4">
        <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>
        <Link href="/exams" className="text-sm font-semibold text-brand-700">← Back to exams</Link>
      </div>
    );
  else if (!attempt) content = <LogoLoader size="section" className="min-h-96" />;
  else if (attempt.result) content = <Review attempt={attempt} result={attempt.result} />;
  else if (!attempt.questions.length) content = <Gate attempt={attempt} error={error} onBegin={begin} />;
  else {
    const state = proctor ?? attempt.proctor;
    const away = !watch.inFullscreen || !watch.focused;
    content = (
      <>
        <Watermark text={`${attempt.candidate ?? ""} · ${attempt.id}`} />
        <div className={away ? "invisible" : undefined} aria-hidden={away}>
          <Runner attempt={attempt} onGraded={graded} />
        </div>
        {away && (
          <Shield
            strikes={state?.strikes ?? 0}
            maxStrikes={state?.maxStrikes ?? MAX_STRIKES}
            onReturn={async () => {
              if (await watch.enterFullscreen()) void watch.send([{ type: "warning_acknowledged" }]);
            }}
          />
        )}
      </>
    );
  }

  return (
    <div
      ref={rootRef}
      className="relative select-none print:hidden [&:fullscreen]:overflow-y-auto [&:fullscreen]:bg-[var(--color-paper,#fff)] [&:fullscreen]:px-4 [&:fullscreen]:py-6 sm:[&:fullscreen]:px-10"
    >
      <div className="mx-auto max-w-4xl">{content}</div>
    </div>
  );
}

/** Before the proctored session starts (or after a reload): rules, checks, and the full-screen start. */
function Gate({ attempt, error, onBegin }: { attempt: Attempt; error: string | null; onBegin: () => Promise<void> }) {
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  // The gate only renders in the browser, after the attempt loads.
  const [checks] = useState(() => ({ fullscreen: fullscreenSupported(), extended: extendedDisplay() }));
  const lvl = levels.find((l) => l.slug === attempt.level);
  const resuming = attempt.proctor !== null;
  const blocked = !checks.fullscreen || checks.extended;

  return (
    <div className="mx-auto max-w-2xl space-y-6 rounded-3xl border border-ink-100 bg-white p-8 shadow-sm">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">Proctored exam · Level {lvl?.number}</p>
        <h1 className="mt-2 text-2xl font-semibold text-ink-900">{resuming ? "You left the exam" : "Ready when you are"}</h1>
        <p className="mt-2 text-sm text-ink-500">
          {resuming
            ? "Reopening the exam after leaving it counts as leaving, and your timer kept running. Answers you picked in this browser are kept."
            : "The timer starts when you enter full screen, not before."}
        </p>
      </div>
      {resuming && attempt.proctor && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Warnings used: {attempt.proctor.strikes} of {attempt.proctor.maxStrikes - 1}. Continuing may end the attempt.
        </p>
      )}
      <ProctorRulesList />
      {!checks.fullscreen && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          This browser can&apos;t run full screen (iPhone Safari can&apos;t). Open this page on a computer, a tablet, or Chrome on Android.
        </p>
      )}
      {checks.extended && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          A second display is connected. Disconnect it (or turn off screen extension), then reload this page.
        </p>
      )}
      <label className="flex items-start gap-3 text-sm text-ink-700">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5" />
        I&apos;ll answer on my own, without AI tools, notes, search or help, and I agree to these rules.
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/exams" className="text-sm font-semibold text-brand-700">← Back to exams</Link>
        <button
          onClick={async () => {
            setBusy(true);
            await onBegin();
            setBusy(false);
          }}
          disabled={!agreed || busy || blocked}
          className="rounded-full bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/20 disabled:opacity-50"
        >
          <Pending when={busy}>{resuming ? "Return to full screen and continue" : "Enter full screen and start"}</Pending>
        </button>
      </div>
    </div>
  );
}

/** Covers the questions whenever the learner is out of full screen or the window lost focus. */
function Shield({ strikes, maxStrikes, onReturn }: { strikes: number; maxStrikes: number; onReturn: () => void }) {
  const left = maxStrikes - strikes;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-ink-900/90 p-6 text-center backdrop-blur" role="alertdialog" aria-modal="true" aria-labelledby="shield-title">
      <div className="max-w-md space-y-4 rounded-3xl bg-white p-8 shadow-2xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-red-600">Exam paused</p>
        <h2 id="shield-title" className="text-xl font-semibold text-ink-900">
          {strikes > 0 ? "You left the exam" : "Return to full screen"}
        </h2>
        <p className="text-sm text-ink-500">
          {strikes > 0
            ? left <= 1
              ? "This was your warning. If you leave full screen, switch tab or app, or click outside the exam again, the attempt ends as a fail."
              : `You have ${left - 1} warning${left - 1 === 1 ? "" : "s"} left.`
            : "The questions are hidden until you're back in full screen. The timer keeps running."}
        </p>
        <button onClick={onReturn} className="rounded-full bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white">
          Return to the exam
        </button>
      </div>
    </div>
  );
}

/** Faint repeating name and attempt id, so photos or screenshots of questions are traceable. */
function Watermark({ text }: { text: string }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-10 overflow-hidden opacity-[0.05]">
      <div className="-rotate-[20deg] text-sm font-semibold leading-[5rem] text-ink-900" style={{ width: "200%", marginLeft: "-50%" }}>
        {Array.from({ length: 40 }, (_, i) => (
          <p key={i} className="whitespace-nowrap">
            {`${text}    `.repeat(8)}
          </p>
        ))}
      </div>
    </div>
  );
}

function Runner({ attempt, onGraded }: { attempt: Attempt; onGraded: (a: Attempt) => void }) {
  const n = attempt.questions.length;
  // Restored from this browser after a refresh.
  const [answers, setAnswers] = useState<(number | null)[]>(() => readSaved(attempt.id, n).answers);
  const [flags, setFlags] = useState<boolean[]>(() => readSaved(attempt.id, n).flags);
  const [current, setCurrent] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const offset = attempt.offsetMs ?? 0;
  const deadline = new Date(attempt.expiresAt).getTime();
  const [left, setLeft] = useState<number | null>(null);
  const submitted = useRef(false);
  const lvl = levels.find((l) => l.slug === attempt.level);

  useEffect(() => {
    localStorage.setItem(storeKey(attempt.id), JSON.stringify({ answers, flags }));
  }, [attempt.id, answers, flags]);

  const submit = useCallback(async () => {
    if (submitted.current) return;
    submitted.current = true;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`/api/exams/attempts/${encodeURIComponent(attempt.id)}/submit`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.message ?? "Submit failed");
      localStorage.removeItem(storeKey(attempt.id));
      window.scrollTo({ top: 0 });
      onGraded(body);
    } catch {
      submitted.current = false;
      setSubmitting(false);
      setSubmitError("Couldn't submit. Check your connection and try again.");
    }
  }, [answers, attempt.id, onGraded]);

  useEffect(() => {
    const tick = () => {
      const ms = Math.max(0, deadline - (Date.now() + offset));
      setLeft(ms);
      if (ms === 0) void submit();
    };
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [deadline, offset, submit]);

  // Warn before leaving mid-exam.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (!submitted.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const q = attempt.questions[current];
  const answered = answers.filter((a) => a !== null).length;
  const mins = left === null ? null : Math.floor(left / 60000);
  const secs = left === null ? null : Math.floor((left % 60000) / 1000);
  const low = left !== null && left < 120_000;

  return (
    <div className="space-y-6">
      <div className="sticky top-[calc(var(--header-h)+0.5rem)] [:fullscreen_&]:top-0 z-30 -mx-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink-100 bg-white/95 px-4 py-3 shadow-sm backdrop-blur">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">Level {lvl?.number} exam</p>
          <p className="text-sm font-semibold text-ink-900">
            Question {current + 1} of {n} · {answered} answered · pass mark {attempt.passPct}%
          </p>
        </div>
        <p
          className={`rounded-full px-4 py-1.5 font-mono text-lg font-semibold tabular-nums ${low ? "animate-pulse bg-red-50 text-red-600" : "bg-ink-50 text-ink-900"}`}
          aria-live="off"
          aria-label="Time left"
        >
          {mins === null ? "--:--" : `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`}
        </p>
      </div>

      <nav aria-label="Questions" className="flex flex-wrap gap-1.5">
        {attempt.questions.map((qq, i) => (
          <button
            key={qq.id}
            onClick={() => setCurrent(i)}
            aria-current={i === current}
            className={`relative h-9 w-9 rounded-lg border text-sm font-semibold tabular-nums transition ${
              i === current
                ? "border-brand-600 bg-brand-600 text-white"
                : answers[i] !== null
                  ? "border-brand-200 bg-brand-50 text-brand-700"
                  : "border-ink-100 bg-white text-ink-500"
            }`}
          >
            {i + 1}
            {flags[i] && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-gold-500" aria-label="flagged" />}
          </button>
        ))}
      </nav>

      <article className="space-y-5 rounded-2xl border border-ink-100 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
          {q.difficulty} · {q.topics.join(" · ")}
        </p>
        <h2 className="font-display text-xl font-semibold text-ink-900">{q.title}</h2>
        <RichText text={q.scenario} className="text-ink-700" />
        {q.code && <CodeBlock code={q.code} />}
        <p className="font-semibold text-ink-900">{q.prompt}</p>
        <div role="radiogroup" className="space-y-2">
          {q.choices.map((c, i) => {
            const picked = answers[current] === i;
            return (
              <button
                key={i}
                role="radio"
                aria-checked={picked}
                onClick={() => setAnswers((a) => a.map((v, j) => (j === current ? (v === i ? null : i) : v)))}
                className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${
                  picked ? "border-brand-600 bg-brand-50 text-ink-900 ring-1 ring-brand-600" : "border-ink-100 text-ink-700 hover:border-brand-200"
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
            onClick={() => setFlags((f) => f.map((v, j) => (j === current ? !v : v)))}
            className={`rounded-full border px-4 py-2 text-sm ${flags[current] ? "border-gold-500 bg-gold-100 text-gold-600" : "border-ink-200 text-ink-500"}`}
          >
            {flags[current] ? "Flagged for review" : "Flag for review"}
          </button>
          <div className="flex gap-2">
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
              <button onClick={() => setConfirming(true)} className="rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white">
                Finish exam
              </button>
            )}
          </div>
        </div>
      </article>

      {current < n - 1 && (
        <div className="text-right">
          <button onClick={() => setConfirming(true)} className="text-sm font-semibold text-brand-700 underline">
            Finish and submit now
          </button>
        </div>
      )}

      {confirming && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink-900/40 p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
            <h3 id="confirm-title" className="text-lg font-semibold text-ink-900">Submit your exam?</h3>
            <p className="text-sm text-ink-500">
              You answered {answered} of {n}.
              {answered < n && ` ${n - answered} unanswered question${n - answered === 1 ? "" : "s"} will count as wrong.`}
              {flags.some(Boolean) && ` You flagged ${flags.filter(Boolean).length} to review.`} You can&apos;t change answers after submitting.
            </p>
            {submitError && <p className="text-sm text-red-600">{submitError}</p>}
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirming(false)} disabled={submitting} className="rounded-full border border-ink-200 px-4 py-2 text-sm">
                Keep working
              </button>
              <button onClick={submit} disabled={submitting} className="rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">
                <Pending when={submitting}>{submitting ? "Grading…" : "Submit"}</Pending>
              </button>
            </div>
          </div>
        </div>
      )}
      {submitting && !confirming && <p className="text-center text-sm text-ink-500">Time&apos;s up. Grading your answers…</p>}
      {submitError && !confirming && (
        <p className="text-center text-sm text-red-600">
          {submitError}{" "}
          <button onClick={submit} className="underline">Retry</button>
        </p>
      )}
    </div>
  );
}

function Review({ attempt, result }: { attempt: Attempt; result: Result }) {
  const lvl = levels.find((l) => l.slug === attempt.level);
  const { signedIn } = useProgress();
  const terminated = attempt.proctor?.status === "terminated";
  const voided = attempt.proctor?.review === "voided";
  const excused = attempt.proctor?.review === "excused";

  return (
    <div className="space-y-8">
      <Link href="/exams" className="text-sm font-semibold text-brand-700">← All exams</Link>
      <header
        className={`rounded-3xl border p-8 ${result.passed ? "border-emerald-200 bg-gradient-to-br from-emerald-50 to-white" : "border-amber-200 bg-gradient-to-br from-amber-50 to-white"}`}
      >
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">Level {lvl?.number}: {lvl?.title}</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink-900">
          {terminated
            ? "Attempt ended: you left the exam"
            : voided
              ? "Result voided after review"
              : result.late
                ? "Time ran out"
                : result.passed
                  ? "Passed. Promotion unlocked."
                  : "Not this time"}
        </h1>
        <p className="mt-3 text-lg text-ink-700">
          <span className="font-display text-4xl font-semibold tabular-nums text-ink-900">{result.pct}%</span>{" "}
          <span className="text-ink-500">
            ({result.score} of {result.total} correct, pass mark {attempt.passPct}%)
          </span>
        </p>
        <p className="mt-2 text-sm text-ink-500">
          {terminated
            ? `${attempt.proctor?.endReason ?? "You left the exam"} after a warning, so the proctor ended the attempt as a fail. ${
                excused ? "An admin excused it, so you can retry now." : `You can retry after ${TERMINATED_COOLDOWN_HOURS} hours.`
              }`
            : voided
              ? "An admin reviewed this attempt's proctoring log and withdrew the result."
              : result.late
            ? "The attempt wasn't submitted before the timer ran out, so it counts as a fail."
            : result.passed
              ? `You earned ${XP.exam} XP${signedIn ? " and the exam now counts toward your level badge and rank" : ""}.`
              : "Your weakest topics are below. Right answers stay hidden until you pass, so revisit those modules, then try again after a short cooldown."}
        </p>
      </header>

      {!!result.topics.length && !result.late && !terminated && (
        <section>
          <h2 className="text-lg font-semibold text-ink-900">By topic</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {result.topics.map((t) => {
              const p = t.correct / t.total;
              return (
                <li key={t.topic} className="rounded-xl border border-ink-100 bg-white px-4 py-3">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-ink-900">{t.topic}</span>
                    <span className="tabular-nums text-ink-500">{t.correct}/{t.total}</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-100">
                    <div className={`h-full rounded-full ${p >= 0.7 ? "bg-emerald-500" : p >= 0.5 ? "bg-gold-500" : "bg-red-500"}`} style={{ width: `${p * 100}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {!terminated && <AnswerList attempt={attempt} result={result} />}
    </div>
  );
}

/** Each question with the learner's pick and, where revealed, the right answer and explanations. */
function AnswerList({ attempt, result }: { attempt: Attempt; result: Result }) {
  const [onlyWrong, setOnlyWrong] = useState(!result.passed);
  if (result.reviewHidden)
    return (
      <p className="rounded-xl bg-ink-50 px-4 py-3 text-sm text-ink-500">
        Answers for this attempt are hidden while you have a retake of this exam in progress. They come back once you submit it.
      </p>
    );
  // A hidden answer is null, so check picked too: a skip must never match it.
  const isRight = (r: Result["review"][number]) => r.picked !== null && r.picked === r.correct;
  const items = attempt.questions.map((q, i) => ({ q, r: result.review[i], n: i + 1 })).filter(({ r }) => !onlyWrong || !isRight(r));

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-ink-900">{result.passed ? "Answers and explanations" : "Your answers"}</h2>
        <label className="flex items-center gap-2 text-sm text-ink-500">
          <input type="checkbox" checked={onlyWrong} onChange={(e) => setOnlyWrong(e.target.checked)} /> Only show mistakes
        </label>
      </div>
      {items.length === 0 && <p className="text-sm text-ink-500">No mistakes. Nicely done.</p>}
      {items.map(({ q, r, n }) => {
        const right = isRight(r);
        return (
          <article key={q.id} className="space-y-4 rounded-2xl border border-ink-100 bg-white p-6 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-lg font-semibold text-ink-900">
                {n}. {q.title}
              </h3>
              <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${right ? "bg-emerald-50 text-emerald-700" : r.picked === null ? "bg-ink-50 text-ink-500" : "bg-red-50 text-red-600"}`}>
                {right ? "Correct" : r.picked === null ? "Skipped" : "Wrong"}
              </span>
            </div>
            <RichText text={q.scenario} className="text-sm text-ink-700" />
            {q.code && <CodeBlock code={q.code} />}
            <p className="font-semibold text-ink-900">{q.prompt}</p>
            <ul className="space-y-2">
              {q.choices.map((c, i) => {
                const isCorrect = i === r.correct;
                const isPicked = i === r.picked;
                return (
                  <li
                    key={i}
                    className={`rounded-xl border px-4 py-3 text-sm ${isCorrect ? "border-emerald-300 bg-emerald-50" : isPicked ? "border-red-200 bg-red-50" : "border-ink-100"}`}
                  >
                    <p className="flex gap-3 text-ink-900">
                      <span className="font-mono text-xs text-ink-500">{letter(i)}</span>
                      <span className="font-medium">{c}</span>
                      {isCorrect && <span className="ml-auto text-xs font-semibold text-emerald-700">Right answer</span>}
                      {isPicked && !isCorrect && <span className="ml-auto text-xs font-semibold text-red-600">Your answer</span>}
                    </p>
                    {r.explanations[i] && <p className="mt-1 pl-6 text-ink-500">{r.explanations[i]}</p>}
                  </li>
                );
              })}
            </ul>
            {r.correct === null && (
              <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
                The right answer unlocks when you pass this exam. Topic: {q.topics.join(", ") || "General"}.
              </p>
            )}
            {r.takeaway && (
              <p className="rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-700">
                <strong>Remember:</strong> {r.takeaway}
              </p>
            )}
          </article>
        );
      })}
    </section>
  );
}
