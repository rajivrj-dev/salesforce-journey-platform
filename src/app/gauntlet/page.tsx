import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { isDbConfigured } from "@/db";
import { currentUserId } from "@/lib/auth";
import { gauntletTrials, ultimateBadge, type GauntletTrialMeta } from "@/content/gauntlet/catalog";
import { gauntletOverview, type GauntletOverview, type TrialStatus } from "@/lib/gauntlet-store";
import { GAUNTLET_COOLDOWN_DAYS, GAUNTLET_PASS_PCT } from "@/lib/gauntlet-rules";
import { XP, ranks } from "@/lib/gamification";
import { GAUNTLET_MIN_RANK } from "@/lib/gauntlet-rules";
import { BadgeMedallion } from "@/components/badge-medallion";
import { LogoLoader } from "@/components/logo-loader";
import { RarityMeter } from "@/components/gauntlet/rarity-meter";
import StartTrial from "./start-trial";

export const metadata: Metadata = { title: "The Gauntlet" };

export default function GauntletPage() {
  return (
    <div className="space-y-10">
      <header className="relative overflow-hidden rounded-3xl bg-ink-900 px-6 py-10 text-white shadow-xl sm:px-10">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#b4233c]/30 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-gold-500/15 blur-3xl" />
        <div className="relative max-w-3xl space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#ef5d75]">Ultimate challenge</p>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">The Gauntlet</h1>
          <p className="text-lg text-ink-200">
            Five trials built for working architects and senior developers. Each one is a live GlobalMart crisis in four timed stages, and your decisions
            change what happens next. Most people who enter will not clear them. That is the point.
          </p>
          <ul className="grid gap-x-8 gap-y-2 pt-2 text-sm text-ink-200 sm:grid-cols-2">
            <li>⏱ Every stage has its own clock. Run out and the trial is over.</li>
            <li>🔀 Your calls branch the scenario. A bad call costs you later.</li>
            <li>🎯 Clear at {GAUNTLET_PASS_PCT}% with no critical mistakes.</li>
            <li>🔒 Proctored, no AI or notes. Answers only appear if you clear.</li>
            <li>♻️ Failed? Wait {GAUNTLET_COOLDOWN_DAYS} days before the same trial.</li>
            <li>
              🏅 Each clear: a rare badge and {XP.gauntlet} XP. All five: {ultimateBadge.icon} {ultimateBadge.name}.
            </li>
          </ul>
          <div className="flex flex-wrap gap-3 pt-3">
            <Link href="/gauntlet/hall-of-fame" className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-ink-900">
              Hall of Fame →
            </Link>
            <span className="rounded-full border border-white/20 px-5 py-2 text-sm text-ink-200">Entry: {ranks[GAUNTLET_MIN_RANK].name} rank or above</span>
          </div>
        </div>
      </header>
      <Suspense fallback={<LogoLoader size="section" className="min-h-64" />}>
        <Trials />
      </Suspense>
    </div>
  );
}

async function Trials() {
  await connection();
  const userId = isDbConfigured() ? await currentUserId() : null;
  const overview = userId ? await gauntletOverview(userId) : null;
  return (
    <div className="space-y-6">
      {overview && !overview.access.allowed && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          <strong>Locked.</strong> {overview.access.reason}{" "}
          {overview.access.needsPro ? (
            <Link href="/pro" className="font-semibold underline">
              See Pro
            </Link>
          ) : (
            <>
              Earn XP across the courses and pass the level exams to get there.{" "}
              <Link href="/exams" className="font-semibold underline">
                Go to exams
              </Link>
            </>
          )}
        </p>
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        {gauntletTrials.map((t) => (
          <TrialCard key={t.slug} trial={t} status={overview?.trials.find((s) => s.slug === t.slug) ?? null} access={overview?.access ?? null} />
        ))}
      </div>
    </div>
  );
}

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

function TrialCard({ trial, status, access }: { trial: GauntletTrialMeta; status: TrialStatus | null; access: GauntletOverview["access"] | null }) {
  const cleared = Boolean(status?.cleared);
  return (
    <article
      className={`flex flex-col gap-5 rounded-3xl border p-6 shadow-sm ${cleared ? "border-[#b4233c]/30 bg-gradient-to-br from-rose-50 to-white" : "border-ink-100 bg-white"}`}
    >
      <div className="flex items-start gap-4">
        <BadgeMedallion label={trial.badge.name} glyph={trial.badge.icon} tone="ultimate" earned={cleared} size={60} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
            {trial.stages} stages · {trial.minutes} min · {trial.basis}
          </p>
          <h2 className="mt-1 text-xl font-semibold text-ink-900">{trial.title}</h2>
          <p className="mt-1 text-sm font-medium text-ink-700">{trial.tagline}</p>
        </div>
      </div>
      <p className="text-sm text-ink-500">{trial.premise}</p>
      <ul className="flex flex-wrap gap-1.5">
        {trial.domains.map((d) => (
          <li key={d} className="rounded-full bg-ink-50 px-2.5 py-1 text-xs font-medium text-ink-700">
            {d}
          </li>
        ))}
      </ul>
      <RarityMeter clears={status?.clears ?? 0} challengers={status?.challengers ?? 0} />
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 pt-4">
        <p className="text-sm text-ink-500">
          {cleared
            ? `Cleared ${date(status!.clearedAt!)}. Badge: ${trial.badge.name}.`
            : status?.attempts
              ? `${status.attempts} attempt${status.attempts === 1 ? "" : "s"}, best ${status.bestPct ?? 0}%.`
              : "Not attempted yet."}
        </p>
        {cleared ? (
          <span className="rounded-full bg-[#b4233c] px-4 py-1.5 text-sm font-semibold text-white">Cleared</span>
        ) : status?.nextAttemptAt ? (
          <span className="rounded-full bg-ink-50 px-4 py-1.5 text-sm text-ink-500">Reopens {date(status.nextAttemptAt)}</span>
        ) : (
          <StartTrial slug={trial.slug} resumeId={status?.openAttemptId ?? null} locked={!access?.allowed} signedOut={!access} />
        )}
      </div>
    </article>
  );
}
