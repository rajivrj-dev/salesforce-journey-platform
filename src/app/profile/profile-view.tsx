"use client";

import Link from "next/link";
import BadgeMedallion from "@/components/badge-medallion";
import { useProgress } from "@/components/progress-provider";
import { ranks } from "@/lib/gamification";

export default function ProfileView() {
  const p = useProgress();
  if (!p.loaded) return <p className="text-zinc-500">Loading your progress…</p>;
  const levelBadges = p.badges.filter((b) => b.level !== undefined);
  const achievements = p.badges.filter((b) => b.level === undefined);

  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-zinc-500">{p.signedIn ? p.user?.name : "Guest learner"}</p>
          <h1 className="text-3xl font-bold tracking-tight">{p.rank.name}</h1>
          <p className="mt-1 text-zinc-600 dark:text-zinc-400">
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
          <Link href="/login" className="rounded-md bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800">
            Sign in to save and get ranked
          </Link>
        )}
        {p.signedIn && (
          <Link href="/login" className="text-sm text-zinc-500 hover:underline">
            Account
          </Link>
        )}
      </header>

      <section aria-labelledby="ladder">
        <h2 id="ladder" className="mb-3 text-lg font-semibold">
          Career ladder
        </h2>
        <div className="h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
          <div className="h-full rounded-full bg-sky-600" style={{ width: `${p.toNext * 100}%` }} />
        </div>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          {p.next ? `${p.next.minXp - p.xp} XP to ${p.next.name}` : "Top rank reached"}
        </p>
        <ol className="mt-4 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          {ranks.map((r, i) => (
            <li
              key={r.name}
              className={`rounded-md border px-3 py-2 ${i === p.rankIndex ? "border-sky-600 bg-sky-50 font-semibold dark:bg-sky-950" : i < p.rankIndex ? "border-zinc-200 dark:border-zinc-800" : "border-dashed border-zinc-300 text-zinc-500 dark:border-zinc-700"}`}
            >
              {r.name}
              <span className="block font-mono text-xs font-normal text-zinc-500">{r.minXp} XP</span>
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
              <BadgeMedallion name={b.name} icon={b.icon} tone={b.tone} earned={b.value === 1} progress={b.value} caption={b.description} />
              <span className="text-[11px] text-zinc-500">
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
              <BadgeMedallion name={b.name} icon={b.icon} tone={b.tone} earned={b.value === 1} progress={b.value} caption={b.description} />
              <span className="text-center text-[11px] text-zinc-500">{b.description}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
