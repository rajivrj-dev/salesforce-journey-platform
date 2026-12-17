"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { animate, motion, useReducedMotion } from "motion/react";
import { kindLabel, nextRankHint } from "@/lib/gamification";
import { nextStep, pathProgress, upcoming, type PathStep } from "@/lib/learning-path";
import { useProgress, XP, type ActivityKind } from "@/lib/progress";

const AUTO_KEY = "sfj-auto-advance";
const COUNTDOWN = 8;

/* Auto-continue preference, shared by every tab through the storage event. */
const autoListeners = new Set<() => void>();
const subscribeAuto = (fn: () => void) => {
  autoListeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    autoListeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
};
const readAuto = () => localStorage.getItem(AUTO_KEY) !== "off";
function setAuto(on: boolean) {
  localStorage.setItem(AUTO_KEY, on ? "on" : "off");
  autoListeners.forEach((fn) => fn());
}
const useAutoAdvance = () => useSyncExternalStore(subscribeAuto, readAuto, () => true);

export type Before = { xp: number; rankIndex: number; toNext: number };

const stepLabel = (s: PathStep) => (s.kind === "exam" ? "Level exam" : kindLabel[s.kind]);

/**
 * The moment after finishing a course step: XP, rank progress, streak and path
 * progress update on the spot, then the learner is taken to the next step after
 * a short countdown they can cancel (or turn off for good).
 */
export function CompletionMoment({ id, kind, before, onClose }: { id: string; kind: ActivityKind; before: Before; onClose: () => void }) {
  const p = useProgress();
  const router = useRouter();
  const reduce = useReducedMotion();
  const auto = useAutoAdvance();
  const [left, setLeft] = useState(COUNTDOWN);
  const [cancelled, setCancelled] = useState(false);
  const goRef = useRef<HTMLAnchorElement>(null);
  const xpRef = useRef<HTMLSpanElement>(null);

  const done = useMemo(() => new Set([...p.done, id]), [p.done, id]);
  const next = useMemo(() => nextStep(done, id), [done, id]);
  const later = useMemo(() => (next ? upcoming(done, next, 2) : []), [done, next]);
  const prog = pathProgress(done, next);
  const rankedUp = p.rankIndex > before.rankIndex;
  const counting = Boolean(next) && auto && !cancelled;

  // Countdown, paused while the tab is in the background.
  useEffect(() => {
    if (!counting) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") setLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [counting]);

  const pushed = useRef(false);
  useEffect(() => {
    if (counting && left <= 0 && next && !pushed.current) {
      pushed.current = true;
      router.push(next.href);
    }
  }, [counting, left, next, router]);

  // Escape stays on the page; focus the main action for keyboard users (once, on open).
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    goRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // XP counts up from the old total to the new one.
  useEffect(() => {
    const el = xpRef.current;
    if (!el) return;
    if (reduce) {
      el.textContent = p.xp.toLocaleString();
      return;
    }
    const c = animate(before.xp, p.xp, { duration: 1.1, ease: "easeOut", onUpdate: (v) => (el.textContent = Math.round(v).toLocaleString()) });
    return () => c.stop();
  }, [before.xp, p.xp, reduce]);

  const barFrom = rankedUp ? 0 : before.toNext;
  const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 260, damping: 20 };

  return createPortal(
    <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto p-4">
      <motion.div
        aria-hidden
        className="absolute inset-0 bg-ink-900/50 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        onClick={onClose}
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="completion-title"
        initial={reduce ? false : { opacity: 0, y: 24, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={spring}
        className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white text-center shadow-2xl"
      >
        {!reduce && <Confetti />}

        <div className="bg-gradient-to-br from-ink-900 via-ink-900 to-brand-700 px-6 pb-6 pt-7 text-white">
          <motion.svg
            viewBox="0 0 52 52"
            className="mx-auto h-14 w-14"
            initial={reduce ? false : { scale: 0.4, rotate: -20 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={spring}
            aria-hidden
          >
            <circle cx="26" cy="26" r="24" fill="#10b981" />
            <motion.path
              d="m15 27 7 7 15-16"
              fill="none"
              stroke="white"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reduce ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ delay: 0.25, duration: 0.45, ease: "easeOut" }}
            />
          </motion.svg>
          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">{kindLabel[kind]} complete</p>
          <h2 id="completion-title" className="mt-1 font-display text-2xl font-semibold">
            {rankedUp ? `Promoted to ${p.rank.name}!` : "Nice work. Status updated."}
          </h2>

          <div className="mt-4 flex items-center justify-center gap-3">
            <motion.span
              initial={reduce ? false : { y: 8, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="rounded-full bg-gold-400 px-3 py-1 text-sm font-bold text-ink-900"
            >
              +{XP[kind]} XP
            </motion.span>
            <span className="text-sm text-ink-200">
              <span ref={xpRef} className="font-semibold tabular-nums text-white">
                {p.xp.toLocaleString()}
              </span>{" "}
              XP total
            </span>
          </div>

          {/* Rank progress */}
          <div className="mx-auto mt-4 max-w-xs text-left">
            <div className="flex justify-between text-[11px] text-ink-200">
              <span className="font-semibold text-white">{p.rank.name}</span>
              <span>{p.next ? p.next.name : "Top rank"}</span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/15">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-gold-400 to-emerald-400"
                initial={{ width: `${barFrom * 100}%` }}
                animate={{ width: `${p.toNext * 100}%` }}
                transition={reduce ? { duration: 0 } : { delay: 0.35, duration: 0.9, ease: "easeOut" }}
              />
            </div>
            <p className="mt-1 text-[11px] text-ink-200">{nextRankHint(p)}</p>
          </div>
        </div>

        <div className="space-y-4 px-6 py-5">
          {/* Streak + path progress */}
          <div className="grid grid-cols-2 gap-3 text-left">
            <div className="rounded-2xl bg-gold-100/60 p-3">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-ink-900">
                <Flame lit={p.streak.current > 0} />
                {p.streak.current}-day streak
              </p>
              <WeekDots week={p.streak.week} frozen={p.streak.frozenWeek} />
            </div>
            <div className="rounded-2xl bg-brand-50 p-3">
              <p className="text-sm font-semibold text-ink-900">
                {prog.finished}/{prog.total} steps
              </p>
              <p className="mt-0.5 text-[11px] text-ink-500">
                {next ? `Level ${next.levelNumber}: ${prog.levelFinished}/${prog.levelTotal} done` : "Whole path done"}
              </p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white">
                <div className="h-full rounded-full bg-brand-600" style={{ width: `${prog.pct * 100}%` }} />
              </div>
            </div>
          </div>

          {next ? (
            <>
              <div className="rounded-2xl border border-ink-100 p-4 text-left">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-600">
                  Up next · {stepLabel(next)}
                  {next.minutes ? ` · ${next.minutes} min` : ""}
                </p>
                <p className="mt-0.5 font-display text-lg font-semibold text-ink-900">{next.title}</p>
                {later.length > 0 && (
                  <p className="mt-1 truncate text-xs text-ink-500">Then: {later.map((s) => s.title).join(" · ")}</p>
                )}
              </div>

              <div className="flex items-center gap-3">
                <Link
                  ref={goRef}
                  href={next.href}
                  className="relative flex flex-1 items-center justify-center gap-2 overflow-hidden rounded-full bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-brand-600/25 transition hover:bg-brand-700"
                >
                  {counting && (
                    <motion.span
                      aria-hidden
                      className="absolute inset-y-0 left-0 bg-white/15"
                      initial={{ width: "0%" }}
                      animate={{ width: "100%" }}
                      transition={{ duration: COUNTDOWN, ease: "linear" }}
                    />
                  )}
                  <span className="relative">{counting ? `Continuing in ${Math.max(left, 0)}s` : "Continue"} →</span>
                </Link>
                <button onClick={counting ? () => setCancelled(true) : onClose} className="rounded-full px-4 py-3 text-sm font-medium text-ink-500 hover:bg-ink-50 hover:text-ink-900">
                  {counting ? "Cancel" : "Stay here"}
                </button>
              </div>
              <label className="flex items-center justify-center gap-2 text-xs text-ink-500">
                <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} className="accent-brand-600" />
                Auto-continue after each lesson
              </label>
              <p className="sr-only" aria-live="polite">
                {counting && left === COUNTDOWN ? `Continuing to ${next.title} in ${COUNTDOWN} seconds. Press Escape to stay.` : ""}
              </p>
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-ink-700">You have finished every course on the path. Time to prove it in war rooms and labs.</p>
              <div className="flex gap-3">
                <Link ref={goRef} href="/war-rooms" className="flex-1 rounded-full bg-brand-600 px-5 py-3 text-sm font-semibold text-white">
                  Open war rooms
                </Link>
                <button onClick={onClose} className="rounded-full px-4 py-3 text-sm font-medium text-ink-500 hover:bg-ink-50">
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>,
    document.body,
  );
}

export function Flame({ lit }: { lit: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`h-4 w-4 ${lit ? "streak-flame text-orange-500" : "text-ink-200"}`} fill="currentColor" aria-hidden>
      <path d="M12 2c1 3.5-1.5 5-1.5 7.5 0 1.4 1 2.5 2.3 2.5 1.6 0 2.4-1.4 2.2-3.2C17.4 10.6 19 13 19 15.5 19 19.1 15.9 22 12 22s-7-2.9-7-6.5C5 10.8 9.8 8.3 12 2Z" />
    </svg>
  );
}

/** The last 7 days: orange where the learner was active, ice blue where a streak freeze covered the day. */
export function WeekDots({ week, frozen }: { week: boolean[]; frozen?: boolean[] }) {
  const iced = frozen?.filter(Boolean).length ?? 0;
  return (
    <div
      className="mt-1.5 flex gap-1"
      aria-label={`Active ${week.filter(Boolean).length} of the last 7 days${iced ? `, ${iced} covered by a streak freeze` : ""}`}
    >
      {week.map((on, i) => (
        <span
          key={i}
          className={`h-1.5 flex-1 rounded-full ${on ? "bg-orange-400" : frozen?.[i] ? "bg-sky-300" : "bg-white"} ${i === 6 ? "ring-1 ring-orange-300" : ""}`}
        />
      ))}
    </div>
  );
}

const CONFETTI = ["#f2b544", "#3b6cf5", "#10b981", "#f97316", "#a855f7"];

function Confetti() {
  const bits = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        x: (i / 21 - 0.5) * 340 + ((i * 37) % 23) - 11,
        y: -120 - ((i * 53) % 90),
        r: ((i * 71) % 360) - 180,
        c: CONFETTI[i % CONFETTI.length],
        d: 0.05 * (i % 6),
      })),
    [],
  );
  return (
    <div aria-hidden className="pointer-events-none absolute left-1/2 top-24 z-10">
      {bits.map((b, i) => (
        <motion.span
          key={i}
          className="absolute h-2 w-1.5 rounded-[1px]"
          style={{ background: b.c }}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
          animate={{ x: b.x, y: [0, b.y, b.y + 220], rotate: b.r * 3, opacity: [1, 1, 0] }}
          transition={{ duration: 1.6, delay: b.d, ease: "easeOut", times: [0, 0.4, 1] }}
        />
      ))}
    </div>
  );
}
