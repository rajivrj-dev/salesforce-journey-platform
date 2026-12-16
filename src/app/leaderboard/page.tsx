import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import BadgeMedallion from "@/components/badge-medallion";
import { isDbConfigured } from "@/db";
import { leaderboard } from "@/lib/progress-store";
import YourStanding from "./your-standing";

export const metadata: Metadata = { title: "Global leaderboard" };

export default function LeaderboardPage() {
  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Global leaderboard</h1>
        <p className="mt-2 text-zinc-600 dark:text-zinc-400">
          Every learner, ranked by XP. Earn XP by finishing modules, war rooms, decisions and scenario sets.
        </p>
      </header>
      <YourStanding />
      <Suspense fallback={<p className="text-zinc-500">Loading rankings…</p>}>
        <Rankings />
      </Suspense>
    </div>
  );
}

async function Rankings() {
  await connection();
  if (!isDbConfigured()) return <p className="text-zinc-500">The leaderboard goes live once sign-in is switched on.</p>;
  const rows = await leaderboard(50);
  if (!rows.length) return <p className="text-zinc-500">No one is ranked yet. Finish a module to claim #1.</p>;
  return (
    <ol className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
      {rows.map((r) => (
        <li key={r.userId} className="flex items-center gap-4 px-4 py-3">
          <span className={`w-8 text-right font-mono text-sm ${r.position <= 3 ? "font-bold text-amber-600" : "text-zinc-500"}`}>
            #{r.position}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{r.name}</p>
            <p className="text-xs text-zinc-500">{r.rank}</p>
          </div>
          <div className="hidden gap-1 sm:flex">
            {r.badges.slice(0, 6).map((b) => (
              <BadgeMedallion key={b.id} name={b.name} icon={b.icon} tone={b.tone} earned size="sm" />
            ))}
            {r.badges.length > 6 && <span className="self-center text-xs text-zinc-500">+{r.badges.length - 6}</span>}
          </div>
          <span className="w-20 text-right font-mono text-sm">{r.xp} XP</span>
        </li>
      ))}
    </ol>
  );
}
