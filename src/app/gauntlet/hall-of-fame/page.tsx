import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { isDbConfigured } from "@/db";
import { gauntletTrials, ultimateBadge } from "@/content/gauntlet/catalog";
import { hallOfFame, type HallOfFame } from "@/lib/gauntlet-store";
import { BadgeMedallion } from "@/components/badge-medallion";
import { LogoLoader } from "@/components/logo-loader";
import { RarityMeter } from "@/components/gauntlet/rarity-meter";

export const metadata: Metadata = { title: "Gauntlet Hall of Fame" };

export default function HallOfFamePage() {
  return (
    <div className="space-y-10">
      <header className="max-w-3xl space-y-3">
        <Link href="/gauntlet" className="text-sm font-semibold text-brand-700">← The Gauntlet</Link>
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#b4233c]">Hall of Fame</p>
        <h1 className="text-4xl font-semibold text-ink-900">The few who cleared it</h1>
        <p className="text-ink-500">
          Every member who has cleared a Gauntlet trial, in the order they did it. The first name on each list took the first clear. A clear withdrawn after an integrity review
          disappears from here.
        </p>
      </header>
      <Suspense fallback={<LogoLoader size="section" className="min-h-64" />}>
        <Board />
      </Suspense>
    </div>
  );
}

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

async function Board() {
  await connection();
  const hall: HallOfFame = isDbConfigured() ? await hallOfFame() : { entries: [], legends: [], stats: {} };
  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-3xl bg-ink-900 p-8 text-white">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-gold-500/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-6">
          <BadgeMedallion label={ultimateBadge.name} glyph={ultimateBadge.icon} tone="ultimate" earned size={84} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-gold-400">{ultimateBadge.name}</p>
            <h2 className="mt-1 text-2xl font-semibold">Cleared all {gauntletTrials.length} trials</h2>
            {hall.legends.length ? (
              <ol className="mt-3 flex flex-wrap gap-2">
                {hall.legends.map((l, i) => (
                  <li key={i} className="rounded-full bg-white/10 px-3 py-1 text-sm">
                    <span className="tabular-nums text-ink-200">#{i + 1}</span> <span className="font-semibold">{l.name}</span>{" "}
                    <span className="text-ink-200">· {date(l.at)}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-2 text-ink-200">No one yet. The first name here will be remembered.</p>
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {gauntletTrials.map((t) => {
          const rows = hall.entries.filter((e) => e.trial === t.slug);
          const stats = hall.stats[t.slug] ?? { challengers: 0, clears: 0 };
          return (
            <section key={t.slug} className="space-y-4 rounded-3xl border border-ink-100 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-4">
                <BadgeMedallion label={t.badge.name} glyph={t.badge.icon} tone="ultimate" earned={rows.length > 0} size={52} />
                <div>
                  <h2 className="text-lg font-semibold text-ink-900">{t.title}</h2>
                  <p className="text-sm text-ink-500">Badge: {t.badge.name}</p>
                </div>
              </div>
              <RarityMeter clears={stats.clears} challengers={stats.challengers} />
              {rows.length ? (
                <ol className="divide-y divide-ink-100 rounded-2xl border border-ink-100">
                  {rows.slice(0, 50).map((r, i) => (
                    <li key={i} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                      <span className="w-8 shrink-0 font-mono tabular-nums text-ink-500">#{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate font-semibold text-ink-900">
                        {r.name}
                        {i === 0 && <span className="ml-2 rounded-full bg-gold-100 px-2 py-0.5 text-xs font-semibold text-gold-600">First clear</span>}
                      </span>
                      <span className="shrink-0 tabular-nums text-ink-500">
                        {r.pct}% · {r.minutes} min · {date(r.clearedAt)}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="rounded-2xl bg-ink-50 px-4 py-6 text-center text-sm text-ink-500">Unclaimed. Be the first.</p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
