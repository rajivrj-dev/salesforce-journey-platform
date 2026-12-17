"use client";

import Link from "next/link";
import { BadgeMedallion } from "@/components/badge-medallion";
import { useProgress } from "@/components/progress-provider";
import { nextRankHint, ranks } from "@/lib/gamification";
import { LogoLoader } from "@/components/logo-loader";

export default function ProfileView() {
  const p = useProgress();
  if (!p.loaded) return <LogoLoader size="section" className="min-h-96" />;
  const levelBadges = p.badges.filter((b) => b.level !== undefined);
  const achievements = p.badges.filter((b) => b.level === undefined);

  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ink-500">{p.signedIn ? p.user?.name : "Guest learner"}</p>
          <h1 className="text-3xl font-bold tracking-tight">{p.rank.name}</h1>
          <p className="mt-1 text-ink-500 dark:text-ink-500">
            {p.xp} XP · {p.earned.length} of {p.badges.length} badges
            {p.position && p.learners ? (
              <>
                {" · "}
                <Link href="/leaderboard" className="font-semibold text-amber-600 hover:underline">
                  #{p.position} of {p.learners} globally
                </Link>
              </>
            ) : null}
          </p>
        </div>
        {!p.signedIn && p.authConfig?.enabled && (
          <Link href="/login" className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
            Sign in to save and get ranked
          </Link>
        )}
        {p.signedIn && (
          <Link href="/settings" className="text-sm text-ink-500 hover:underline">
            Account settings
          </Link>
        )}
      </header>

      <section aria-labelledby="ladder">
        <h2 id="ladder" className="mb-3 text-lg font-semibold">
          Career ladder
        </h2>
        <div className="h-2 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-100">
          <div className={`h-full rounded-full ${p.examGate !== null ? "bg-gold-500" : "bg-brand-600"}`} style={{ width: `${p.toNext * 100}%` }} />
        </div>
        <p className="mt-2 text-sm text-ink-500 dark:text-ink-500">
          {p.examGate !== null && <span aria-hidden>🔒 </span>}
          {nextRankHint(p)}
        </p>
        <ol className="mt-4 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          {ranks.map((r, i) => (
            <li
              key={r.name}
              className={`rounded-md border px-3 py-2 ${i === p.rankIndex ? "border-brand-600 bg-brand-50 font-semibold dark:bg-brand-50" : i < p.rankIndex ? "border-ink-100 dark:border-ink-100" : "border-dashed border-ink-200 text-ink-500 dark:border-ink-200"}`}
            >
              {r.name}
              <span className="block font-mono text-xs font-normal text-ink-500">{r.minXp} XP</span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="level-badges">
        <h2 id="level-badges" className="mb-4 text-lg font-semibold">
          Level badges
        </h2>
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          {levelBadges.map((b) => (
            <div key={b.id} className="flex flex-col items-center gap-1">
              <BadgeMedallion label={b.name} glyph={b.icon} tone={b.tone} earned={b.value === 1} />
              <span className={`text-center text-xs font-semibold ${b.value === 1 ? "text-ink-900" : "text-ink-500"}`}>{b.name}</span>
              <span className="text-[11px] text-ink-500">
                Level {b.level}
                {b.value === null ? " · coming soon" : b.value < 1 ? ` · ${Math.round(b.value * 100)}%` : ""}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="achievements">
        <h2 id="achievements" className="mb-4 text-lg font-semibold">
          Achievements
        </h2>
        <div className="grid grid-cols-3 gap-6 sm:grid-cols-6">
          {achievements.map((b) => (
            <div key={b.id} className="flex flex-col items-center gap-1">
              <BadgeMedallion label={b.name} glyph={b.icon} tone={b.tone} earned={b.value === 1} />
              <span className={`text-center text-xs font-semibold ${b.value === 1 ? "text-ink-900" : "text-ink-500"}`}>{b.name}</span>
              <span className="text-center text-[11px] text-ink-500">{b.description}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
