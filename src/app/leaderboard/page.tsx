import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { BadgeMedallion } from "@/components/badge-medallion";
import { isDbConfigured } from "@/db";
import { leaderboard } from "@/lib/progress-store";
import YourStanding from "./your-standing";

export const metadata: Metadata = { title: "Global leaderboard" };

export default function LeaderboardPage() {
  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Global leaderboard</h1>
        <p className="mt-2 text-ink-500 dark:text-ink-500">
          Every learner, ranked by XP. Earn XP by finishing modules, war rooms, decisions and scenario sets.
        </p>
      </header>
      <YourStanding />
      <Suspense fallback={<p className="text-ink-500">Loading rankings…</p>}>
        <Rankings />
      </Suspense>
    </div>
  );
}

async function Rankings() {
  await connection();
  if (!isDbConfigured()) return <p className="text-ink-500">The leaderboard goes live once sign-in is switched on.</p>;
  const rows = await leaderboard(50);
  if (!rows.length) return <p className="text-ink-500">No one is ranked yet. Finish a module to claim #1.</p>;
  return (
    <ol className="divide-y divide-ink-100 rounded-xl border border-ink-100 dark:divide-ink-100 dark:border-ink-100">
      {rows.map((r) => (
        <li key={r.userId} className="flex items-center gap-4 px-4 py-3">
          <span className={`w-8 text-right font-mono text-sm ${r.position <= 3 ? "font-bold text-amber-600" : "text-ink-500"}`}>
            #{r.position}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{r.name}</p>
            <p className="text-xs text-ink-500">{r.rank}</p>
          </div>
          <div className="hidden gap-1 sm:flex">
            {r.badges.slice(0, 6).map((b) => (
              <BadgeMedallion key={b.id} label={b.name} glyph={b.icon} tone={b.tone} earned size={32} />
            ))}
            {r.badges.length > 6 && <span className="self-center text-xs text-ink-500">+{r.badges.length - 6}</span>}
          </div>
          <span className="w-20 text-right font-mono text-sm">{r.xp} XP</span>
        </li>
      ))}
    </ol>
  );
}
