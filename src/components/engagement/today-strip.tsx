"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Countdown } from "@/components/engagement/countdown";
import { Snowflake, TierCrest } from "@/components/engagement/icons";
import { useProgress } from "@/components/progress-provider";
import { DAILY_MINUTES, tiers } from "@/lib/engagement-rules";

type Today = {
  daily: { day: string; nextAt: string; done: boolean; score: number | null; total: number };
  league: { tier: number; joined: boolean; position: number | null; xp: number; size: number; promote: number; endsAt: string };
  freezes: number;
};

/** Member home: today's challenge and this week's league, side by side. Signed-in learners only. */
export function TodayStrip() {
  const p = useProgress();
  const [today, setToday] = useState<Today | null>(null);

  useEffect(() => {
    if (!p.loaded || !p.signedIn) return;
    fetch("/api/engagement")
      .then((r) => (r.ok ? r.json() : null))
      .then(setToday)
      .catch(() => setToday(null));
  }, [p.loaded, p.signedIn]);

  if (!p.loaded || !p.signedIn) return null;
  if (!today) return <div className="grid gap-4 sm:grid-cols-2" aria-hidden><div className="h-36 animate-pulse rounded-3xl bg-ink-50" /><div className="h-36 animate-pulse rounded-3xl bg-ink-50" /></div>;

  const { daily, league } = today;
  const tier = tiers[league.tier];
  const atRisk = p.streak.current > 0 && !p.streak.activeToday;
  const inPromo = league.joined && league.position !== null && league.position <= league.promote && league.tier < tiers.length - 1;

  return (
    <section aria-label="Today" className="grid gap-4 sm:grid-cols-2">
      <Link
        href="/daily"
        className={`group relative overflow-hidden rounded-3xl border p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg ${
          daily.done ? "border-emerald-100 bg-emerald-50/50" : "border-gold-200 bg-gradient-to-br from-gold-100/80 to-white"
        }`}
      >
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-600">Daily challenge</p>
        {daily.done ? (
          <>
            <p className="mt-2 font-display text-2xl font-semibold text-ink-900">
              Done today · {daily.score}/{daily.total}
            </p>
            <p className="mt-1 text-sm text-ink-500">
              Next one in <Countdown to={daily.nextAt} />. Review today&apos;s answers →
            </p>
          </>
        ) : (
          <>
            <p className="mt-2 font-display text-2xl font-semibold text-ink-900">{daily.total} questions · {DAILY_MINUTES} minutes</p>
            <p className="mt-1 text-sm text-ink-700">
              {atRisk ? `Keep your ${p.streak.current}-day streak alive.` : "The same five calls for everyone today."}{" "}
              <span className="font-semibold text-brand-700 transition group-hover:translate-x-1">Start →</span>
            </p>
          </>
        )}
        <p className="mt-3 flex items-center gap-1.5 text-xs text-sky-700">
          <Snowflake /> {today.freezes} streak {today.freezes === 1 ? "freeze" : "freezes"} ready
        </p>
      </Link>

      <Link href="/leagues" className="group relative overflow-hidden rounded-3xl bg-ink-900 p-6 text-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
        <div aria-hidden className="absolute -right-8 -top-8 h-40 w-40 rounded-full opacity-30 blur-2xl" style={{ background: tier.color }} />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">{tier.name} League</p>
            {league.joined ? (
              <>
                <p className="mt-2 font-display text-2xl font-semibold">
                  #{league.position} of {league.size}
                </p>
                <p className="mt-1 text-sm text-ink-200">
                  {league.xp} XP · {inPromo ? "in the promotion zone" : "ends in "}
                  {!inPromo && <Countdown to={league.endsAt} />}
                </p>
              </>
            ) : (
              <>
                <p className="mt-2 font-display text-2xl font-semibold">Join this week</p>
                <p className="mt-1 text-sm text-ink-200">Your first XP puts you in a group of up to 30.</p>
              </>
            )}
          </div>
          <TierCrest color={tier.color} size={48} />
        </div>
      </Link>
    </section>
  );
}
