"use client";

import Link from "next/link";
import { nextRankHint } from "@/lib/gamification";
import { useProgress } from "@/lib/progress";

/** Header chip: current rank and progress to the next one. Hidden on phones when signed in: the account menu shows the same stats there. */
export function ProgressChip() {
  const p = useProgress();
  if (!p.signedIn && p.authConfig?.enabled !== false) return null;
  return (
    <Link
      href="/journey"
      className={`group items-center gap-3 rounded-full ${p.signedIn ? "hidden sm:flex" : "flex"} border border-ink-100 bg-white py-1.5 pl-1.5 pr-4 shadow-sm transition hover:border-brand-200 hover:shadow`}
      title={nextRankHint(p)}
    >
      <span className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-gold-400 to-gold-600 text-[11px] font-bold text-white shadow-inner">
        {p.rankIndex + 1}
      </span>
      <span className="hidden flex-col leading-tight sm:flex">
        <span className="text-xs font-semibold text-ink-900">{p.rank.name}</span>
        <span className="mt-0.5 h-1 w-16 overflow-hidden rounded-full bg-ink-100">
          <span className={`block h-full rounded-full transition-[width] duration-700 ${p.examGate !== null ? "bg-gold-500" : "bg-brand-600"}`} style={{ width: `${Math.round(p.toNext * 100)}%` }} />
        </span>
      </span>
      <span className="text-xs font-semibold tabular-nums text-brand-700">{p.xp} XP</span>
      {p.position && (
        <span className="text-xs font-semibold tabular-nums text-gold-600" title={`#${p.position} of ${p.learners} learners globally`}>
          #{p.position}
        </span>
      )}
    </Link>
  );
}
