"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import Link from "next/link";
import { isKnownActivity, rankFor } from "@/lib/gamification";
import { useProgress, XP, type ActivityKind } from "@/lib/progress";
import { learningPath } from "@/lib/learning-path";
import { CompletionMoment, type Before } from "@/components/completion-moment";

/**
 * "Mark as complete" with an XP reward animation and a rank-up banner when a new rank is reached.
 * Course path steps (modules, deep dives) open the completion moment instead, which moves the learner on.
 */
export function CompleteButton({ id, kind, label = "Mark as complete" }: { id: string; kind: ActivityKind; label?: string }) {
  const p = useProgress();
  const done = p.isDone(id);
  const [burst, setBurst] = useState<{ rankUp: string | null } | null>(null);
  const [moment, setMoment] = useState<Before | null>(null);

  const complete = () => {
    if (done || !isKnownActivity(id, p.catalog)) return;
    // Same rule as the server, exam gate included, so the banner never promises a rank that isn't given.
    const after = rankFor(p.xp + XP[kind], new Set([...p.done, id]));
    p.markDone(id, kind);
    if (learningPath(p.catalog).isPathStep(id)) {
      setMoment({ xp: p.xp, rankIndex: p.rankIndex, toNext: p.toNext });
      return;
    }
    const rankUp = after.rankIndex > p.rankIndex ? after.rank.name : null;
    setBurst({ rankUp });
    setTimeout(() => setBurst(null), rankUp ? 4200 : 2200);
  };

  return (
    <div className="not-prose relative my-10 flex flex-col items-center gap-3 rounded-2xl border border-ink-100 bg-white p-6 text-center shadow-sm">
      {done ? (
        <>
          <p className="flex items-center gap-2 font-semibold text-emerald-700">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="m5 12 5 5 9-10" /></svg>
            Completed · +{XP[kind]} XP earned
          </p>
          <button onClick={() => p.markUndone(id)} className="text-xs text-ink-500 underline-offset-2 hover:underline">
            Mark as not done
          </button>
        </>
      ) : (
        <>
          <p className="text-sm text-ink-500">Finished? Claim your XP and move closer to Architect.</p>
          {p.loaded && !p.signedIn && p.authConfig?.enabled && (
            <p className="text-xs text-ink-500">
              <Link href="/login" className="font-medium text-brand-700 underline-offset-2 hover:underline">
                Sign in
              </Link>{" "}
              to keep your XP on every device and appear on the global leaderboard.
            </p>
          )}
          <button
            onClick={complete}
            className="rounded-full bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-brand-600/20 transition hover:-translate-y-0.5 hover:bg-brand-700 active:translate-y-0"
          >
            {label} · +{XP[kind]} XP
          </button>
        </>
      )}

      {moment && <CompletionMoment id={id} kind={kind} before={moment} onClose={() => setMoment(null)} />}

      <AnimatePresence>
        {burst && (
          <m.div
            key="xp"
            initial={{ opacity: 0, y: 10, scale: 0.8 }}
            animate={{ opacity: 1, y: -40, scale: 1 }}
            exit={{ opacity: 0, y: -70 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 rounded-full bg-gold-400 px-4 py-1.5 text-sm font-bold text-ink-900 shadow-lg"
            aria-live="polite"
          >
            +{XP[kind]} XP
          </m.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {burst?.rankUp && (
          <m.div
            key="rank"
            role="status"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-x-0 top-24 z-50 mx-auto w-fit rounded-2xl border border-gold-400 bg-white px-8 py-5 text-center shadow-2xl"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-600">Promotion</p>
            <p className="mt-1 font-display text-2xl font-semibold text-ink-900">You are now a {burst.rankUp}</p>
            <p className="mt-1 text-sm text-ink-500">GlobalMart has noticed. Keep climbing.</p>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
