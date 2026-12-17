"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/community/ui";
import { Countdown } from "@/components/engagement/countdown";
import { TierCrest } from "@/components/engagement/icons";
import { useProgress } from "@/components/progress-provider";
import { GROUP_SIZE, LEAGUE_XP, SELF_REPORTED_DAILY_CAP, SELF_REPORTED_SHARE, tiers, type LeagueOutcome } from "@/lib/engagement-rules";

type Row = { position: number; userId: string; name: string; image: string | null; xp: number; me: boolean };

type League = {
  week: string;
  endsAt: string;
  tier: number;
  joined: boolean;
  members: Row[];
  promote: number;
  relegate: number;
  promoteMinXp: number;
  lastWeek: { tier: number; position: number | null; size: number; outcome: LeagueOutcome | null } | null;
};

export default function LeagueView() {
  const p = useProgress();
  const [league, setLeague] = useState<League | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!p.loaded || !p.signedIn) return;
    fetch("/api/leagues")
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.message ?? "Couldn't load your league.");
        setLeague(body);
      })
      .catch((e: Error) => setError(e.message));
  }, [p.loaded, p.signedIn]);

  if (p.loaded && !p.signedIn)
    return (
      <p className="text-ink-500">
        <Link href="/login?next=/leagues" className="font-semibold text-brand-700 hover:underline">
          Sign in
        </Link>{" "}
        to join a weekly league.
      </p>
    );
  if (error) return <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>;
  if (!league)
    return (
      <div role="status" aria-label="Loading your league" className="space-y-4">
        <div className="h-40 animate-pulse rounded-3xl bg-ink-50" />
        <div className="h-96 animate-pulse rounded-2xl bg-ink-50" />
      </div>
    );

  const tier = tiers[league.tier];
  const n = league.members.length;
  const me = league.members.find((m) => m.me);
  const relegateFrom = n - league.relegate; // positions above this index move down
  const top = league.tier === tiers.length - 1;

  return (
    <div className="space-y-8">
      {league.lastWeek?.outcome && <LastWeek last={league.lastWeek} />}

      <header className="relative overflow-hidden rounded-3xl bg-ink-900 p-6 text-white sm:p-8">
        <div aria-hidden className="absolute -right-10 -top-10 h-56 w-56 rounded-full opacity-25 blur-3xl" style={{ background: tier.color }} />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <TierCrest color={tier.color} size={64} />
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">Weekly league</p>
              <h1 className="font-display text-3xl font-semibold">{tier.name} League</h1>
              <p className="mt-1 text-sm text-ink-200">
                Ends in <Countdown to={league.endsAt} /> · resets every Monday 00:00 UTC
              </p>
            </div>
          </div>
          {me ? (
            <div className="sm:text-right">
              <p className="font-display text-4xl font-semibold tabular-nums">#{me.position}</p>
              <p className="text-sm text-ink-200">
                of {n} · {me.xp} league XP
              </p>
            </div>
          ) : (
            <Link href="/daily" className="rounded-full bg-gold-400 px-5 py-2.5 text-sm font-semibold text-ink-900 transition hover:-translate-y-0.5">
              Earn XP to join this week →
            </Link>
          )}
        </div>
        <TierLadder current={league.tier} />
      </header>

      {me && <Hint league={league} me={me} />}

      {league.joined ? (
        <section aria-labelledby="table-title" className="space-y-2">
          <h2 id="table-title" className="sr-only">
            League table
          </h2>
          <ol className="overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-sm">
            {league.members.map((m, i) => {
              const up = i < league.promote && !top;
              const down = league.relegate > 0 && i >= relegateFrom;
              return (
                <li key={m.userId}>
                  {i === league.promote && league.promote > 0 && !top && <ZoneLine label="Promotion zone" tone="up" />}
                  {i === relegateFrom && league.relegate > 0 && <ZoneLine label="Relegation zone" tone="down" />}
                  <div
                    className={`league-row flex items-center gap-3 px-4 py-3 ${m.me ? "bg-brand-50" : ""} ${i ? "border-t border-ink-100" : ""}`}
                    style={{ "--i": i } as React.CSSProperties}
                  >
                    <span
                      className={`w-7 text-right font-mono text-sm font-semibold ${up ? "text-emerald-700" : down ? "text-red-600" : "text-ink-500"}`}
                    >
                      {m.position}
                    </span>
                    <span className="w-4 text-center text-xs" aria-label={up ? "Promotion zone" : down ? "Relegation zone" : undefined}>
                      {up ? "▲" : down ? "▼" : ""}
                    </span>
                    <Avatar name={m.name} size={32} />
                    <span className="min-w-0 flex-1 truncate font-medium text-ink-900">
                      {m.name}
                      {m.me && <span className="ml-2 rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-semibold uppercase text-white">You</span>}
                    </span>
                    <span className="font-mono text-sm tabular-nums text-ink-900">{m.xp} XP</span>
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="text-xs text-ink-500">
            Groups hold up to {GROUP_SIZE} learners in the same tier.{" "}
            {top ? "Champion is the top tier: hold your place." : `The top ${league.promote} move up (with at least ${league.promoteMinXp} XP).`}{" "}
            {league.relegate > 0 ? `The bottom ${league.relegate} move down.` : "Nobody moves down from a group this small."}
          </p>
        </section>
      ) : (
        <section className="rounded-2xl border border-dashed border-ink-200 bg-white p-6 text-center">
          <p className="font-semibold text-ink-900">You&apos;re not in a group yet this week</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-ink-500">
            Your first league XP of the week puts you in a group of up to {GROUP_SIZE} {tier.name} learners. The quickest start is today&apos;s
            5-minute challenge.
          </p>
          <Link href="/daily" className="mt-4 inline-block rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white">
            Take the daily challenge
          </Link>
        </section>
      )}

      <HowXpWorks />
    </div>
  );
}

function ZoneLine({ label, tone }: { label: string; tone: "up" | "down" }) {
  return (
    <p
      className={`flex items-center gap-2 border-t px-4 py-1 text-[11px] font-semibold uppercase tracking-wider ${
        tone === "up" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-red-200 bg-red-50 text-red-700"
      }`}
    >
      {tone === "up" ? "▲ Above: " : "▼ Below: "}
      {label}
    </p>
  );
}

function TierLadder({ current }: { current: number }) {
  return (
    <ol className="relative mt-6 flex items-end gap-2 overflow-x-auto pb-1" aria-label="League tiers">
      {tiers.map((t, i) => (
        <li
          key={t.name}
          aria-current={i === current ? "step" : undefined}
          className={`flex min-w-16 flex-1 flex-col items-center gap-1 rounded-xl px-2 py-2 text-center transition ${
            i === current ? "bg-white/15 ring-1 ring-white/40" : i < current ? "opacity-70" : "opacity-40"
          }`}
        >
          <TierCrest color={t.color} size={i === current ? 30 : 22} />
          <span className="text-[11px] font-semibold">{t.name}</span>
        </li>
      ))}
    </ol>
  );
}

function Hint({ league, me }: { league: League; me: Row }) {
  const top = league.tier === tiers.length - 1;
  const inPromo = !top && me.position <= league.promote;
  const cut = league.members[league.promote - 1];
  let text: string;
  if (top) text = "You're in the top tier. Finish high to stay on the podium.";
  else if (inPromo && me.xp < league.promoteMinXp) text = `You're in the promotion zone. Reach ${league.promoteMinXp} XP this week to lock it in.`;
  else if (inPromo) text = "You're in the promotion zone. Keep going: others can still pass you before Sunday night.";
  else if (cut) {
    const gap = Math.max(league.promoteMinXp, cut.xp + 1) - me.xp;
    text = `${gap} XP more puts you in the promotion zone. Today's challenge is worth up to ${LEAGUE_XP.dailyBase + LEAGUE_XP.dailyPerCorrect * 5}.`;
  } else text = "Keep earning XP to climb the table.";
  return (
    <p className={`rounded-2xl px-5 py-3 text-sm font-medium ${inPromo ? "bg-emerald-50 text-emerald-800" : "bg-gold-100/70 text-ink-900"}`}>{text}</p>
  );
}

function LastWeek({ last }: { last: NonNullable<League["lastWeek"]> }) {
  const t = tiers[last.tier];
  const msg =
    last.outcome === "promoted"
      ? `Promoted last week! You finished #${last.position} of ${last.size} in ${t.name}.`
      : last.outcome === "relegated"
        ? `Last week you finished #${last.position} of ${last.size} in ${t.name} and moved down a tier. A good week takes you straight back.`
        : `Last week you finished #${last.position} of ${last.size} in ${t.name}.`;
  return (
    <p
      className={`daily-pop rounded-2xl px-5 py-3 text-sm font-semibold ${
        last.outcome === "promoted" ? "bg-emerald-50 text-emerald-800" : last.outcome === "relegated" ? "bg-red-50 text-red-800" : "bg-ink-50 text-ink-700"
      }`}
    >
      {last.outcome === "promoted" ? "🎉 " : ""}
      {msg}
    </p>
  );
}

function HowXpWorks() {
  const rows = [
    ["Daily challenge", `${LEAGUE_XP.dailyBase} + ${LEAGUE_XP.dailyPerCorrect} per correct answer`],
    ["Scenario lab submitted", `${LEAGUE_XP.lab}`],
    ["Level exam passed", `${LEAGUE_XP.exam}`],
    ["Lessons, war rooms, decisions", `${SELF_REPORTED_SHARE * 100}% of their XP, once each, up to ${SELF_REPORTED_DAILY_CAP} a day`],
  ];
  return (
    <section className="rounded-2xl border border-ink-100 bg-white p-6">
      <h2 className="font-semibold text-ink-900">How league XP works</h2>
      <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 border-b border-ink-50 pb-2">
            <dt className="text-ink-500">{k}</dt>
            <dd className="text-right font-medium text-ink-900">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-ink-500">Checked answers (daily challenge, labs, exams) count in full, so the table rewards real skill.</p>
    </section>
  );
}
