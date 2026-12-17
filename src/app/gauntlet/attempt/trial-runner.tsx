"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { gauntletTrial } from "@/content/gauntlet/catalog";
import { useProgress } from "@/components/progress-provider";
import { XP } from "@/lib/gamification";
import { GAUNTLET_COOLDOWN_DAYS } from "@/lib/gauntlet-rules";
import { MAX_STRIKES, type ProctorState } from "@/lib/proctor-rules";
import { CodeBlock, RichText } from "@/components/exams/rich-text";
import { LogoLoader } from "@/components/logo-loader";
import { Pending } from "@/components/spinner";
import { BadgeMedallion } from "@/components/badge-medallion";
import { ProctorRulesList } from "@/components/proctor/rules-list";
import { Shield, Watermark } from "@/components/proctor/shield";
import { exitFullscreen, extendedDisplay, fullscreenSupported, useProctor, type ProctorReply } from "@/components/proctor/use-proctor";

type Kind = "single" | "multi" | "order";
type PublicItem = { id: string; kind: Kind; prompt: string; code?: { lang: string; source: string }; points: number; options: string[] };
type Stage = {
  id: string;
  title: string;
  minutes: number;
  briefing: string;
  evidence?: { lang: string; source: string };
  consequence: string | null;
  number: number;
  deadline: string;
  items: PublicItem[];
};
type DebriefOption = { label: string; explanation: string; correct: boolean; rightPosition: number | null; picked: boolean; pickedPosition: number | null };
type Result = {
  passed: boolean;
  score: number;
  max: number;
  pct: number;
  passPct: number;
  late: boolean;
  fatal: boolean;
  terminated: boolean;
  voided: boolean;
  stages: { title: string; score: number | null; max: number | null }[];
  debrief: { title: string; lesson: string; consequence: string | null; items: { prompt: string; kind: Kind; options: DebriefOption[]; score: number; max: number }[] }[] | null;
};
type Attempt = {
  id: string;
  trial: string;
  status: "open" | "passed" | "failed";
  stages: number;
  serverNow: string;
  begun: boolean;
  stage: Stage | null;
  result: Result | null;
  proctor: (ProctorState & { review: "cleared" | "voided" | "excused" | null }) | null;
  candidate?: string;
  /** Server clock minus device clock, so a wrong device clock can't stretch a stage. */
  offsetMs?: number;
};

type Answers = Record<string, number[]>;
const letter = (i: number) => String.fromCharCode(65 + i);
const storeKey = (attempt: string, stage: string) => `sfj-gauntlet-${attempt}-${stage}`;

/** Order items start in the shown order; the others start empty. */
const initialAnswers = (stage: Stage): Answers =>
  Object.fromEntries(stage.items.map((i) => [i.id, i.kind === "order" ? i.options.map((_, k) => k) : []]));

function readSaved(attempt: string, stage: Stage): Answers {
  const base = initialAnswers(stage);
  try {
    const v = JSON.parse(localStorage.getItem(storeKey(attempt, stage.id)) ?? "null");
    if (v && typeof v === "object") for (const i of stage.items) if (Array.isArray(v[i.id])) base[i.id] = v[i.id];
  } catch {
    /* ignore */
  }
  return base;
}

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((json as { message?: string }).message ?? "Something went wrong.");
  return json as Attempt;
}

export default function TrialRunner() {
  const id = useSearchParams().get("id") ?? "";
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [proctor, setProctor] = useState<ProctorReply | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const { refresh } = useProgress();
  const base = `/api/gauntlet/attempts/${encodeURIComponent(id)}`;

  // Stage submits don't repeat the candidate's name, so keep the one begin sent for the watermark.
  const accept = useCallback(
    (a: Attempt) => setAttempt((prev) => ({ ...a, candidate: a.candidate ?? prev?.candidate, offsetMs: new Date(a.serverNow).getTime() - Date.now() })),
    [],
  );
  const load = useCallback(
    () =>
      fetch(base)
        .then(async (r) => {
          const body = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(body.message ?? "Couldn't load this attempt.");
          accept(body);
        })
        .catch((e: Error) => setError(e.message)),
    [base, accept],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const running = Boolean(attempt && !attempt.result && attempt.stage);
  const stopRef = useRef<() => void>(() => {});
  const onReply = useCallback(
    (r: ProctorReply) => {
      setProctor(r);
      if (r.ended) {
        stopRef.current();
        exitFullscreen();
        void load();
      }
    },
    [load],
  );
  const watch = useProctor({ endpoint: `${base}/proctor`, active: running, rootRef, onReply });
  useEffect(() => {
    stopRef.current = watch.stop;
  });

  async function begin() {
    // Full screen needs the click itself, so ask for it before any network wait.
    if (!(await watch.enterFullscreen())) {
      setError("Your browser refused full screen. Allow it and try again, or use another browser.");
      return;
    }
    try {
      const a = await post(`${base}/begin`, {
        detail: {
          screen: `${window.screen.width}x${window.screen.height}`,
          viewport: `${window.innerWidth}x${window.innerHeight}`,
          extended: extendedDisplay(),
          touch: navigator.maxTouchPoints > 0,
        },
      });
      setError(null);
      if (a.result || !a.stage) exitFullscreen();
      if (a.proctor) setProctor({ ...a.proctor, ended: Boolean(a.result) });
      accept(a);
    } catch (e) {
      exitFullscreen();
      setError((e as Error).message);
    }
  }

  /** A stage was graded: the next stage, or the end. */
  const advanced = useCallback(
    (a: Attempt) => {
      if (a.result) {
        stopRef.current();
        exitFullscreen();
        if (a.result.passed) void refresh();
      }
      window.scrollTo({ top: 0 });
      accept(a);
    },
    [accept, refresh],
  );

  const meta = gauntletTrial(attempt?.trial ?? "");
  let content;
  if (error && !attempt)
    content = (
      <div className="space-y-4">
        <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>
        <Link href="/gauntlet" className="text-sm font-semibold text-brand-700">← Back to the Gauntlet</Link>
      </div>
    );
  else if (!attempt) content = <LogoLoader size="section" className="min-h-96" />;
  else if (attempt.result) content = <Outcome attempt={attempt} result={attempt.result} />;
  else if (!attempt.stage) content = <Gate attempt={attempt} error={error} onBegin={begin} />;
  else {
    const state = proctor ?? attempt.proctor;
    const away = !watch.inFullscreen || !watch.focused;
    content = (
      <>
        <Watermark text={`${attempt.candidate ?? ""} · ${attempt.id}`} />
        <div className={away ? "invisible" : undefined} aria-hidden={away}>
          <StageRunner key={attempt.stage.id} attempt={attempt} stage={attempt.stage} title={meta?.title ?? "Trial"} base={base} onAdvance={advanced} />
        </div>
        {away && (
          <Shield
            what="trial"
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

/** Rules and checks before the proctored session starts, or after leaving it. */
function Gate({ attempt, error, onBegin }: { attempt: Attempt; error: string | null; onBegin: () => Promise<void> }) {
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checks] = useState(() => ({ fullscreen: fullscreenSupported(), extended: extendedDisplay() }));
  const meta = gauntletTrial(attempt.trial);
  const resuming = attempt.begun;
  const blocked = !checks.fullscreen || checks.extended;

  return (
    <div className="mx-auto max-w-2xl space-y-6 rounded-3xl border border-ink-100 bg-white p-8 shadow-sm">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#b4233c]">The Gauntlet · {meta?.title}</p>
        <h1 className="mt-2 text-2xl font-semibold text-ink-900">{resuming ? "You left the trial" : "This is the hard one"}</h1>
        <p className="mt-2 text-sm text-ink-500">
          {resuming
            ? "Reopening the trial after leaving it counts as leaving, and the stage clock kept running. Picks you made in this browser are kept."
            : `${meta?.stages ?? 4} stages, each with its own clock (${meta?.minutes ?? ""} minutes in all). The first clock starts when you enter full screen. Running out of time on any stage ends the trial. You can't go back to a stage once you submit it.`}
        </p>
      </div>
      {resuming && attempt.proctor && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Warnings used: {attempt.proctor.strikes} of {attempt.proctor.maxStrikes - 1}. Continuing may end the attempt.
        </p>
      )}
      <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-700">
        <li>Some questions ask you to select every right option, or to put steps in order. Those score only when they are exactly right.</li>
        <li>Your decisions change what happens next. Some calls are critical: making one fails the trial whatever your score.</li>
        <li>Nothing tells you how a stage went until the end. If you don&apos;t clear the trial, the answers stay hidden and you can try again in {GAUNTLET_COOLDOWN_DAYS} days.</li>
      </ul>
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
        <Link href="/gauntlet" className="text-sm font-semibold text-brand-700">← Back to the Gauntlet</Link>
        <button
          onClick={async () => {
            setBusy(true);
            await onBegin();
            setBusy(false);
          }}
          disabled={!agreed || busy || blocked}
          className="rounded-full bg-ink-900 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-ink-900/20 disabled:opacity-50"
        >
          <Pending when={busy}>{resuming ? "Return to full screen and continue" : "Enter full screen and begin"}</Pending>
        </button>
      </div>
    </div>
  );
}

const kindHint: Record<Kind, string> = {
  single: "Pick one",
  multi: "Select every option that applies",
  order: "Put these in the right order",
};

function StageRunner({
  attempt,
  stage,
  title,
  base,
  onAdvance,
}: {
  attempt: Attempt;
  stage: Stage;
  title: string;
  base: string;
  onAdvance: (a: Attempt) => void;
}) {
  const [answers, setAnswers] = useState<Answers>(() => readSaved(attempt.id, stage));
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const submitted = useRef(false);
  const deadline = new Date(stage.deadline).getTime();
  const offset = attempt.offsetMs ?? 0;

  useEffect(() => {
    localStorage.setItem(storeKey(attempt.id, stage.id), JSON.stringify(answers));
  }, [attempt.id, stage.id, answers]);

  const submit = useCallback(async () => {
    if (submitted.current) return;
    submitted.current = true;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const next = await post(`${base}/stage`, { stageId: stage.id, answers });
      localStorage.removeItem(storeKey(attempt.id, stage.id));
      onAdvance(next);
    } catch {
      submitted.current = false;
      setSubmitting(false);
      setSubmitError("Couldn't submit. Check your connection and try again. The clock is still running.");
    }
  }, [answers, attempt.id, base, onAdvance, stage.id]);

  useEffect(() => {
    const tick = () => {
      const ms = Math.max(0, deadline - (Date.now() + offset));
      setLeft(ms);
      if (ms === 0) void submit();
    };
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [deadline, offset, submit]);

  const answered = stage.items.filter((i) => i.kind === "order" || answers[i.id]?.length).length;
  const mins = left === null ? null : Math.floor(left / 60000);
  const secs = left === null ? null : Math.floor((left % 60000) / 1000);
  const low = left !== null && left < 60_000;

  const pick = (item: PublicItem, k: number) =>
    setAnswers((a) => {
      const cur = a[item.id] ?? [];
      if (item.kind === "single") return { ...a, [item.id]: cur[0] === k ? [] : [k] };
      return { ...a, [item.id]: cur.includes(k) ? cur.filter((v) => v !== k) : [...cur, k] };
    });
  const move = (item: PublicItem, pos: number, by: -1 | 1) =>
    setAnswers((a) => {
      const seq = [...(a[item.id] ?? item.options.map((_, k) => k))];
      const to = pos + by;
      if (to < 0 || to >= seq.length) return a;
      [seq[pos], seq[to]] = [seq[to], seq[pos]];
      return { ...a, [item.id]: seq };
    });

  return (
    <div className="space-y-6">
      <div className="sticky top-[calc(var(--header-h)+0.5rem)] [:fullscreen_&]:top-0 z-30 -mx-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-ink-900/95 px-4 py-3 text-white shadow-lg backdrop-blur">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#ef5d75]">{title}</p>
          <p className="text-sm font-semibold">
            Stage {stage.number} of {attempt.stages} · {answered}/{stage.items.length} answered
          </p>
        </div>
        <p
          className={`rounded-full px-4 py-1.5 font-mono text-lg font-semibold tabular-nums ${low ? "animate-pulse bg-[#b4233c] text-white" : "bg-white/10 text-white"}`}
          aria-label="Time left in this stage"
        >
          {mins === null ? "--:--" : `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`}
        </p>
      </div>

      {stage.consequence && (
        <div className="rounded-2xl border-l-4 border-[#b4233c] bg-rose-50 px-5 py-4 text-sm text-ink-900">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#b4233c]">What happened next</p>
          <p className="mt-1">{stage.consequence}</p>
        </div>
      )}

      <section className="space-y-4 rounded-2xl border border-ink-100 bg-white p-6 shadow-sm">
        <h1 className="font-display text-2xl font-semibold text-ink-900">{stage.title}</h1>
        <RichText text={stage.briefing} className="text-ink-700" />
        {stage.evidence && <CodeBlock code={stage.evidence} />}
      </section>

      {stage.items.map((item, n) => (
        <article key={item.id} className="space-y-4 rounded-2xl border border-ink-100 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
              {n + 1}. {kindHint[item.kind]}
            </p>
            <p className="text-xs tabular-nums text-ink-500">{item.points} pts</p>
          </div>
          <p className="font-semibold text-ink-900">{item.prompt}</p>
          {item.code && <CodeBlock code={item.code} />}
          {item.kind === "order" ? (
            <ol className="space-y-2">
              {(answers[item.id] ?? []).map((k, pos, seq) => (
                <li key={k} className="flex items-center gap-3 rounded-xl border border-ink-100 px-3 py-2 text-sm text-ink-900">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink-900 font-mono text-xs text-white">{pos + 1}</span>
                  <span className="flex-1">{item.options[k]}</span>
                  <span className="flex shrink-0 flex-col gap-1">
                    <button onClick={() => move(item, pos, -1)} disabled={pos === 0} aria-label="Move up" className="rounded border border-ink-200 px-2 text-xs disabled:opacity-30">
                      ▲
                    </button>
                    <button onClick={() => move(item, pos, 1)} disabled={pos === seq.length - 1} aria-label="Move down" className="rounded border border-ink-200 px-2 text-xs disabled:opacity-30">
                      ▼
                    </button>
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <div role={item.kind === "single" ? "radiogroup" : "group"} className="space-y-2">
              {item.options.map((label, k) => {
                const on = (answers[item.id] ?? []).includes(k);
                return (
                  <button
                    key={k}
                    role={item.kind === "single" ? "radio" : "checkbox"}
                    aria-checked={on}
                    onClick={() => pick(item, k)}
                    className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${
                      on ? "border-ink-900 bg-ink-50 text-ink-900 ring-1 ring-ink-900" : "border-ink-100 text-ink-700 hover:border-ink-200"
                    }`}
                  >
                    <span
                      className={`grid h-6 w-6 shrink-0 place-items-center font-mono text-xs ${item.kind === "single" ? "rounded-full" : "rounded-md"} ${
                        on ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-500"
                      }`}
                    >
                      {item.kind === "multi" && on ? "✓" : letter(k)}
                    </span>
                    <span className="pt-0.5">{label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </article>
      ))}

      <div className="flex flex-wrap items-center justify-end gap-3">
        {submitError && <p className="text-sm text-red-600">{submitError}</p>}
        <button onClick={() => setConfirming(true)} disabled={submitting} className="rounded-full bg-[#b4233c] px-6 py-2.5 text-sm font-semibold text-white shadow-lg disabled:opacity-50">
          <Pending when={submitting}>{stage.number < attempt.stages ? "Lock in and continue" : "Lock in and finish"}</Pending>
        </button>
      </div>

      {confirming && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink-900/50 p-4" role="dialog" aria-modal="true" aria-labelledby="lock-title">
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
            <h2 id="lock-title" className="text-lg font-semibold text-ink-900">Lock in this stage?</h2>
            <p className="text-sm text-ink-500">
              You answered {answered} of {stage.items.length}. You can&apos;t come back to this stage, and the next one starts its clock straight away.
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirming(false)} disabled={submitting} className="rounded-full border border-ink-200 px-4 py-2 text-sm">
                Keep working
              </button>
              <button
                onClick={async () => {
                  await submit();
                  setConfirming(false);
                }}
                disabled={submitting}
                className="rounded-full bg-[#b4233c] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                <Pending when={submitting}>Lock in</Pending>
              </button>
            </div>
          </div>
        </div>
      )}
      {submitting && !confirming && <p className="text-center text-sm text-ink-500">Time&apos;s up. Locking in your answers…</p>}
    </div>
  );
}

function Outcome({ attempt, result }: { attempt: Attempt; result: Result }) {
  const meta = gauntletTrial(attempt.trial);
  const excused = attempt.proctor?.review === "excused";
  const headline = result.voided
    ? "Clear withdrawn after review"
    : result.passed
      ? "Trial cleared"
      : result.terminated
        ? "Trial ended: you left it"
        : result.late
          ? "Out of time"
          : result.fatal
            ? "A critical call ended it"
            : "Not cleared";
  const why = result.voided
    ? "An admin reviewed this attempt's proctoring log and withdrew the clear."
    : result.passed
      ? `You earned the ${meta?.badge.name} badge and ${XP.gauntlet} XP. Very few people will ever see this screen.`
      : result.terminated
        ? `${attempt.proctor?.endReason ?? "You left the trial"} after a warning, so the proctor ended it.`
        : result.late
          ? "A stage clock ran out before you locked it in. In production, the incident doesn't wait."
          : result.fatal
            ? "One of your decisions was a critical mistake, so the trial fails whatever the score. Which one stays secret."
            : `You needed ${result.passPct}%. The answers stay hidden so the trial keeps its teeth.`;

  return (
    <div className="space-y-8">
      <Link href="/gauntlet" className="text-sm font-semibold text-brand-700">← The Gauntlet</Link>
      <header
        className={`relative overflow-hidden rounded-3xl p-8 ${result.passed ? "bg-ink-900 text-white" : "border border-ink-100 bg-white text-ink-900"}`}
      >
        {result.passed && <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#b4233c]/40 blur-3xl" />}
        <div className="relative flex flex-wrap items-center gap-6">
          <BadgeMedallion label={meta?.badge.name ?? "Badge"} glyph={meta?.badge.icon} tone="ultimate" earned={result.passed} size={88} />
          <div className="min-w-0 flex-1">
            <p className={`text-xs font-semibold uppercase tracking-wider ${result.passed ? "text-[#ef5d75]" : "text-ink-500"}`}>{meta?.title}</p>
            <h1 className="mt-1 text-3xl font-semibold">{headline}</h1>
            <p className={`mt-2 text-lg ${result.passed ? "text-ink-200" : "text-ink-700"}`}>
              <span className="font-display text-4xl font-semibold tabular-nums">{result.pct}%</span>{" "}
              <span className={result.passed ? "text-ink-200" : "text-ink-500"}>
                ({result.score} of {result.max} points, clear at {result.passPct}%)
              </span>
            </p>
            <p className={`mt-2 text-sm ${result.passed ? "text-ink-200" : "text-ink-500"}`}>
              {why}
              {!result.passed && !result.voided && (excused ? " An admin excused it, so you can try again now." : ` You can try this trial again in ${GAUNTLET_COOLDOWN_DAYS} days.`)}
            </p>
          </div>
        </div>
      </header>

      {!!result.stages.length && (
        <section>
          <h2 className="text-lg font-semibold text-ink-900">{result.passed ? "Stage by stage" : "Stages you reached"}</h2>
          {!result.passed && <p className="mt-1 text-sm text-ink-500">Scores per stage stay hidden too, so a retake is a fresh test.</p>}
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {result.stages.map((s, i) => (
              <li key={i} className="rounded-xl border border-ink-100 bg-white px-4 py-3" title={s.max !== null ? `${s.score} of ${s.max} points` : undefined}>
                <div className="flex justify-between gap-3 text-sm">
                  <span className="font-medium text-ink-900">{s.title}</span>
                  {s.max !== null && (
                    <span className="shrink-0 tabular-nums text-ink-500">
                      {s.score}/{s.max}
                    </span>
                  )}
                </div>
                {s.max !== null && (
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-100">
                    <div className="h-full rounded-full bg-ink-900" style={{ width: `${s.max ? ((s.score ?? 0) / s.max) * 100 : 0}%` }} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {result.debrief && (
        <section className="space-y-6">
          <h2 className="text-lg font-semibold text-ink-900">Debrief</h2>
          {result.debrief.map((s, si) => (
            <div key={si} className="space-y-4">
              <h3 className="font-display text-xl font-semibold text-ink-900">{s.title}</h3>
              {s.consequence && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-ink-900">{s.consequence}</p>}
              {s.items.map((item, ii) => (
                <article key={ii} className="space-y-3 rounded-2xl border border-ink-100 bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-semibold text-ink-900">{item.prompt}</p>
                    <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${item.score === item.max ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
                      {item.score}/{item.max}
                    </span>
                  </div>
                  <ul className="space-y-2">
                    {item.options.map((o, oi) => (
                      <li
                        key={oi}
                        className={`rounded-xl border px-4 py-3 text-sm ${o.correct ? "border-emerald-300 bg-emerald-50" : o.picked ? "border-amber-200 bg-amber-50" : "border-ink-100"}`}
                      >
                        <p className="flex gap-3 text-ink-900">
                          <span className="font-mono text-xs text-ink-500">{item.kind === "order" ? `#${o.rightPosition}` : letter(oi)}</span>
                          <span className="font-medium">{o.label}</span>
                          {o.picked && <span className="ml-auto shrink-0 text-xs font-semibold text-ink-500">Your pick</span>}
                          {o.pickedPosition !== null && o.pickedPosition !== o.rightPosition && (
                            <span className="ml-auto shrink-0 text-xs font-semibold text-amber-800">You put it #{o.pickedPosition}</span>
                          )}
                        </p>
                        <p className="mt-1 pl-6 text-ink-500">{o.explanation}</p>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
              <p className="rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-700">
                <strong>Lesson:</strong> {s.lesson}
              </p>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
