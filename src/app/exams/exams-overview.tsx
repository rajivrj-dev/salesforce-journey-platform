"use client";

import Link from "next/link";
import { useAppRouter } from "@/lib/use-app-router";
import { useEffect, useState } from "react";
import { levels } from "@/content/registry";
import { examRules } from "@/lib/exam-rules";
import { useProgress } from "@/components/progress-provider";
import { Pending, Spinner } from "@/components/spinner";
import { ProBadge } from "@/components/billing/pro-badge";
import { showsLock, usePlan } from "@/components/billing/use-plan";
import { isProLevel } from "@/lib/billing-rules";

type Status = {
  level: string;
  available: boolean;
  poolSize: number;
  attempts: number;
  passed: boolean;
  bestPct: number | null;
  openAttemptId: string | null;
  nextAttemptAt: string | null;
  history: { id: string; pct: number | null; passed: boolean | null; late: boolean; terminated: boolean; voided: boolean; startedAt: string }[];
};

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export default function ExamsOverview() {
  const router = useAppRouter();
  const { signedIn, authConfig, done, catalog } = useProgress();
  const [exams, setExams] = useState<Status[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const { plan } = usePlan();

  useEffect(() => {
    if (!signedIn) return;
    fetch("/api/exams")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { exams: Status[] }) => setExams(d.exams))
      .catch(() => setError("Couldn't load your exams. Refresh to try again."));
  }, [signedIn]);

  async function start(level: string) {
    setBusy(level);
    setError(null);
    const res = await fetch(`/api/exams/${level}/start`, { method: "POST" });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (res.ok && body.id) router.push(`/exams/attempt?id=${body.id}`);
    else {
      setBusy(null);
      setError(body.message ?? "Couldn't start the exam.");
    }
  }

  return (
    <div className="space-y-8">
      <header className="max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-600">Prove it</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink-900">Level exams</h1>
        <p className="mt-3 text-ink-500">
          Each level ends with a timed, proctored exam that you take on your own, without AI help. Questions are drawn at random from a larger pool and the answer order is shuffled every
          attempt, so no two attempts are the same. Answers are graded on the server and the explanations only appear after you submit.
          Passing earns {""}
          <strong className="text-ink-900">400 XP</strong>, completes the level badge and unlocks your next promotion.
        </p>
        <ul className="mt-4 flex flex-wrap gap-2 text-xs text-ink-700">
          {["Proctored: full screen, no tab or app switching", "No AI tools, notes or help", "One question at a time, flag to revisit", "Short cooldown after a fail", "Weak topics shown after each attempt"].map((t) => (
            <li key={t} className="rounded-full border border-ink-100 bg-white px-3 py-1">{t}</li>
          ))}
        </ul>
      </header>

      {!signedIn && authConfig?.enabled === false && (
        <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Exams need sign-in, which isn&apos;t switched on for this site yet.</p>
      )}
      {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      <div className="grid gap-5 md:grid-cols-2">
        {Object.entries(examRules).map(([slug, rules]) => {
          const lvl = levels.find((l) => l.slug === slug);
          const s = exams?.find((e) => e.level === slug);
          const modulesLeft = catalog.modules.some((m) => m.level === slug && !done.includes(`module:${m.slug}`));
          return (
            <section key={slug} className="flex flex-col rounded-2xl border border-ink-100 bg-white p-6 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">Level {lvl?.number}</p>
                  <h2 className="mt-1 font-display text-xl font-semibold text-ink-900">{lvl?.title}</h2>
                </div>
                <ProBadge level={slug} />
                {s?.passed ? (
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">Passed</span>
                ) : s && s.attempts > 0 ? (
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">Not passed yet</span>
                ) : null}
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
                {[
                  [rules.questions, "questions"],
                  [`${rules.minutes} min`, "time limit"],
                  [`${rules.passPct}%`, "to pass"],
                ].map(([v, l]) => (
                  <div key={String(l)} className="rounded-xl bg-ink-50 py-2">
                    <dt className="sr-only">{l}</dt>
                    <dd className="font-semibold text-ink-900">{v}</dd>
                    <dd className="text-xs text-ink-500">{l}</dd>
                  </div>
                ))}
              </dl>
              {s && (
                <p className="mt-3 text-xs text-ink-500">
                  Pool of {s.poolSize} questions · {s.attempts} attempt{s.attempts === 1 ? "" : "s"}
                  {s.bestPct !== null && <> · best {s.bestPct}%</>}
                </p>
              )}
              {modulesLeft && !s?.passed && (
                <p className="mt-2 text-xs text-ink-500">Tip: work through the level&apos;s modules first. The exam assumes you have.</p>
              )}
              <div className="mt-5">
                {!exams ? (
                  <span className="text-sm text-ink-500">{signedIn && <Spinner label="Loading" />}</span>
                ) : s?.openAttemptId ? (
                  <Link href={`/exams/attempt?id=${s.openAttemptId}`} className="inline-block rounded-full bg-gold-400 px-5 py-2.5 text-sm font-semibold text-ink-900">
                    Resume attempt
                  </Link>
                ) : showsLock(plan) && isProLevel(slug) ? (
                  <Link href="/pro?locked=/exams" className="inline-block rounded-full bg-ink-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-ink-700">
                    Unlock with Pro
                  </Link>
                ) : !s?.available ? (
                  <span className="text-sm text-ink-500">Opening soon: the question pool is still growing.</span>
                ) : s.nextAttemptAt ? (
                  <span className="text-sm text-ink-500">Review your last attempt. Next try opens {when(s.nextAttemptAt)}.</span>
                ) : (
                  <button
                    onClick={() => start(slug)}
                    disabled={busy !== null}
                    className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/20 transition hover:bg-brand-700 disabled:opacity-50"
                  >
                    <Pending when={busy === slug}>{busy === slug ? "Starting…" : s.passed ? "Retake for a better score" : s.attempts ? "Try again" : "Start exam"}</Pending>
                  </button>
                )}
              </div>
              {s?.passed && plan?.billing && (
                <Link href="/certificates" className="mt-3 inline-block text-sm font-semibold text-brand-700 hover:underline">
                  Get your verified certificate →
                </Link>
              )}
              {!!s?.history.length && (
                <ul className="mt-5 divide-y divide-ink-100 border-t border-ink-100 text-sm">
                  {s.history.map((h) => (
                    <li key={h.id}>
                      <Link href={`/exams/attempt?id=${h.id}`} className="flex items-center justify-between py-2 hover:text-brand-700">
                        <span className="text-ink-500">{when(h.startedAt)}</span>
                        <span className={`font-semibold tabular-nums ${h.passed ? "text-emerald-700" : "text-red-600"}`}>
                          {h.terminated ? "Ended: left the exam" : h.voided ? "Voided after review" : h.late ? "Time ran out" : `${h.pct}%`} · Review →
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
