"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { kindLabel, nextRankHint } from "@/lib/gamification";
import { learningPath, type PathStep } from "@/lib/learning-path";
import { useProgress } from "@/lib/progress";
import { Flame, WeekDots } from "@/components/completion-moment";
import { Snowflake } from "@/components/engagement/icons";

const stepLabel = (s: PathStep) => (s.kind === "exam" ? "Level exam" : kindLabel[s.kind]);

/** One short nudge, picked by what matters most right now. */
function nudge(streak: { current: number; activeToday: boolean }, levelLeft: number, levelNumber: number | null) {
  if (streak.current > 0 && !streak.activeToday)
    return `Take today's 5-minute challenge or finish one lesson to keep your ${streak.current}-day streak alive.`;
  if (levelNumber !== null && levelLeft > 0 && levelLeft <= 3)
    return `Only ${levelLeft} step${levelLeft === 1 ? "" : "s"} left to finish Level ${levelNumber}.`;
  if (streak.activeToday) return `Streak safe for today. One more lesson keeps the momentum going.`;
  return "Twenty minutes a day gets you to Architect faster than a weekend binge.";
}

/** "Continue where you left off": the learner's next step, path progress, streak and rank. */
export function ContinueCard() {
  const p = useProgress();
  const reduce = useReducedMotion();
  const done = useMemo(() => new Set(p.done), [p.done]);
  // The first unfinished step of the path, so skipped lessons come back round.
  const path = learningPath(p.catalog);
  const next = useMemo(() => path.nextStep(done), [done, path]);
  const later = useMemo(() => (next ? path.upcoming(done, next, 3) : []), [done, next, path]);
  const prog = path.pathProgress(done, next);

  if (!p.loaded) return <div className="h-56 animate-pulse rounded-3xl bg-ink-50" aria-hidden />;

  const fresh = prog.finished === 0;
  const pct = Math.round(prog.pct * 100);
  const R = 34;
  const C = 2 * Math.PI * R;

  return (
    <section aria-labelledby="continue-title" className="overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-sm">
      <div className="grid gap-0 lg:grid-cols-[1.4fr_1fr]">
        <div className="relative bg-gradient-to-br from-ink-900 via-ink-900 to-brand-700 p-6 text-white sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">
            {fresh ? "Start your journey" : next ? "Continue where you left off" : "Path complete"}
          </p>
          {next ? (
            <>
              <p className="mt-3 text-xs text-ink-200">
                Level {next.levelNumber}: {next.levelTitle} · {stepLabel(next)}
                {next.minutes ? ` · ${next.minutes} min` : ""}
              </p>
              <h2 id="continue-title" className="mt-1 font-display text-2xl font-semibold sm:text-3xl">
                {next.title}
              </h2>
              <Link
                href={next.href}
                className="group mt-5 inline-flex items-center gap-2 rounded-full bg-gold-400 px-6 py-3 text-sm font-semibold text-ink-900 shadow-lg shadow-gold-400/20 transition hover:-translate-y-0.5"
              >
                {fresh ? "Start now" : "Resume"} <span className="transition group-hover:translate-x-1">→</span>
              </Link>
              {later.length > 0 && (
                <ol className="mt-6 space-y-1.5 text-sm text-ink-200">
                  <li className="text-[11px] font-semibold uppercase tracking-wider text-ink-200/80">After that</li>
                  {later.map((s, i) => (
                    <li key={s.id}>
                      <Link href={s.href} className="flex items-center gap-2 hover:text-white">
                        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/10 text-[10px] font-semibold">{i + 2}</span>
                        <span className="truncate">{s.title}</span>
                        <span className="ml-auto shrink-0 text-[11px] text-ink-200/70">{stepLabel(s)}</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              )}
            </>
          ) : (
            <>
              <h2 id="continue-title" className="mt-2 font-display text-2xl font-semibold">You finished every course on the path.</h2>
              <Link href="/war-rooms" className="mt-5 inline-flex rounded-full bg-gold-400 px-6 py-3 text-sm font-semibold text-ink-900">
                Prove it in the war rooms →
              </Link>
            </>
          )}
        </div>

        <div className="flex flex-col gap-5 p-6 sm:p-8">
          <div className="flex items-center gap-5">
            <div className="relative h-20 w-20 shrink-0" role="img" aria-label={`${pct}% of the path done`}>
            <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90" aria-hidden>
              <circle cx="40" cy="40" r={R} fill="none" stroke="currentColor" strokeWidth="8" className="text-ink-100" />
              <m.circle
                cx="40"
                cy="40"
                r={R}
                fill="none"
                stroke="currentColor"
                strokeWidth="8"
                strokeLinecap="round"
                className="text-brand-600"
                strokeDasharray={C}
                initial={{ strokeDashoffset: reduce ? C * (1 - prog.pct) : C }}
                animate={{ strokeDashoffset: C * (1 - prog.pct) }}
                transition={{ duration: reduce ? 0 : 1.1, ease: "easeOut" }}
              />
            </svg>
              <span className="absolute inset-0 grid place-items-center text-[15px] font-semibold tabular-nums text-ink-900">{pct}%</span>
            </div>
            <div>
              <p className="font-semibold text-ink-900">
                {prog.finished} of {prog.total} steps
              </p>
              {next && (
                <p className="text-sm text-ink-500">
                  Level {next.levelNumber}: {prog.levelFinished}/{prog.levelTotal} done
                </p>
              )}
              <p className="mt-1 text-sm text-ink-500">
                <span className="font-semibold text-ink-900">{p.rank.name}</span> · {p.xp.toLocaleString()} XP
              </p>
              <p className="text-xs text-ink-500">{nextRankHint(p)}</p>
            </div>
          </div>

          <div className="rounded-2xl bg-gold-100/60 p-4">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 font-semibold text-ink-900">
                <Flame lit={p.streak.current > 0} />
                {p.streak.current}-day streak
              </p>
              <p className="text-xs text-ink-500">
                Best {p.streak.best}
                {p.freezes !== null && (
                  <span className="ml-2 inline-flex items-center gap-0.5 text-sky-700" title="Streak freezes cover a missed day automatically">
                    <Snowflake /> {p.freezes}
                  </span>
                )}
              </p>
            </div>
            <WeekDots week={p.streak.week} frozen={p.streak.frozenWeek} />
            <p className="mt-1 flex justify-between text-[10px] text-ink-500">
              <span>7 days ago</span>
              <span>Today</span>
            </p>
          </div>

          <p className="text-sm text-ink-700">{nudge(p.streak, prog.levelTotal - prog.levelFinished, next?.levelNumber ?? null)}</p>
        </div>
      </div>
    </section>
  );
}
