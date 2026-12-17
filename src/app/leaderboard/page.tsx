import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { BadgeMedallion } from "@/components/badge-medallion";
import { isDbConfigured } from "@/db";
import { Avatar } from "@/components/community/ui";
import { communityLeaderboard } from "@/lib/community-store";
import { leaderboard } from "@/lib/progress-store";
import YourStanding from "./your-standing";
import { LogoLoader } from "@/components/logo-loader";

export const metadata: Metadata = { title: "Global leaderboard" };

type Search = Promise<Record<string, string | string[] | undefined>>;

export default function LeaderboardPage({ searchParams }: { searchParams: Search }) {
  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Global leaderboard</h1>
      </header>
      <Suspense fallback={<LogoLoader size="section" className="min-h-96" />}>
        <Boards searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Boards({ searchParams }: { searchParams: Search }) {
  const board = (await searchParams).board === "community" ? "community" : "learning";
  const tabs = [
    ["learning", "Learning XP", "/leaderboard"],
    ["community", "Community points", "/leaderboard?board=community"],
  ] as const;
  return (
    <>
      <nav className="-mt-4 flex gap-6 border-b border-ink-100" aria-label="Leaderboards">
        {tabs.map(([id, label, href]) => (
          <Link
            key={id}
            href={href}
            aria-current={board === id ? "page" : undefined}
            className={`-mb-px border-b-2 pb-2.5 text-sm font-semibold ${board === id ? "border-brand-600 text-ink-900" : "border-transparent text-ink-500 hover:text-ink-900"}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      {board === "community" ? (
        <>
          <p className="text-ink-500">
            Members ranked by community points: upvoted and accepted answers, and solved challenges.
          </p>
          <CommunityRankings />
        </>
      ) : (
        <>
          <p className="text-ink-500 dark:text-ink-500">
            Every learner, ranked by XP. Earn XP by finishing modules, war rooms, decisions and scenario sets.
          </p>
          <YourStanding />
          <Rankings />
        </>
      )}
    </>
  );
}

async function CommunityRankings() {
  await connection();
  if (!isDbConfigured()) return <p className="text-ink-500">The leaderboard goes live once sign-in is switched on.</p>;
  const rows = await communityLeaderboard(50);
  if (!rows.length)
    return (
      <p className="text-ink-500">
        No one has community points yet. <Link href="/community" className="font-semibold text-brand-700 hover:underline">Answer a question</Link> to claim #1.
      </p>
    );
  return (
    <ol className="divide-y divide-ink-100 rounded-xl border border-ink-100 bg-white">
      {rows.map((r) => (
        <li key={r.userId} className="flex items-center gap-4 px-4 py-3">
          <span className={`w-8 text-right font-mono text-sm ${r.position <= 3 ? "font-bold text-amber-600" : "text-ink-500"}`}>#{r.position}</span>
          <Avatar name={r.name} size={32} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{r.name}</p>
            <p className="text-xs text-ink-500">
              {r.answers} accepted {r.answers === 1 ? "answer" : "answers"} · {r.solved} {r.solved === 1 ? "challenge" : "challenges"} solved
            </p>
          </div>
          <span className="w-24 text-right font-mono text-sm">{r.points} pts</span>
        </li>
      ))}
    </ol>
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
