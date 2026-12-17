"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { call } from "@/components/community/api";
import { useProgress } from "@/components/progress-provider";
import { ago, repLabel, type RepReason } from "@/lib/community-rules";

type Standing = {
  points: number;
  position: number | null;
  members: number;
  questions: number;
  answers: number;
  accepted: number;
  solved: number;
  recent: { reason: RepReason; points: number; createdAt: string }[];
  collab: { total: number; categories: { id: string; label: string; blurb: string; points: number; count: number }[]; cohorts: string[] };
};

/** Community points and recent point changes, under the learning progress on the profile. */
export default function CommunityCard() {
  const { signedIn, user } = useProgress();
  const [s, setS] = useState<Standing | null>(null);

  useEffect(() => {
    if (!signedIn) return;
    call<Standing>("/api/community/me", "GET").then(setS).catch(() => setS(null));
  }, [signedIn]);

  if (!signedIn || !s) return null;
  const stats = [
    ["Questions", s.questions],
    ["Answers", s.answers],
    ["Accepted", s.accepted],
    ["Challenges solved", s.solved],
  ] as const;

  return (
    <section aria-labelledby="community" className="mt-10 rounded-xl border border-ink-100 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="community" className="text-lg font-semibold">
            Community
          </h2>
          <p className="mt-1 text-sm text-ink-500">
            <span className="font-mono text-2xl font-semibold text-ink-900">{s.points}</span> points
            {s.position && (
              <>
                {" · "}
                <Link href="/leaderboard?board=community" className="font-semibold text-amber-600 hover:underline">
                  #{s.position} of {s.members}
                </Link>
              </>
            )}
          </p>
        </div>
        <div className="flex gap-4 text-sm font-medium">
          <Link href={`/members/${user?.id}`} className="text-brand-700 hover:underline">
            Your public profile
          </Link>
          <Link href="/community" className="text-brand-700 hover:underline">
            Help someone today →
          </Link>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([label, n]) => (
          <div key={label} className="rounded-lg bg-ink-50 px-3 py-2">
            <dt className="text-xs text-ink-500">{label}</dt>
            <dd className="font-mono text-lg font-semibold">{n}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 rounded-lg border border-emerald-100 bg-emerald-50/50 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-ink-900">
            Collaboration <span className="font-mono text-emerald-700">{s.collab.total}</span>
          </h3>
          <Link href="/community/cohorts" className="text-xs font-medium text-brand-700 hover:underline">
            {s.collab.cohorts.length ? "Your cohorts →" : "Join a cohort →"}
          </Link>
        </div>
        <p className="mt-0.5 text-xs text-ink-500">Helping others reason. Separate from XP, exams and rank.</p>
        <dl className="mt-3 grid gap-2 sm:grid-cols-3">
          {s.collab.categories.map((c) => (
            <div key={c.id} className="rounded-md bg-white px-3 py-2">
              <dt className="text-xs text-ink-500">{c.label}</dt>
              <dd className="font-mono text-base font-semibold">{c.points}</dd>
              <dd className="text-[11px] text-ink-500">{c.blurb}</dd>
            </div>
          ))}
        </dl>
      </div>
      {s.recent.length > 0 && (
        <ul className="mt-4 divide-y divide-ink-50 text-sm">
          {s.recent.map((r, i) => (
            <li key={i} className="flex justify-between py-1.5">
              <span className="text-ink-700">
                {repLabel[r.reason] ?? r.reason} <span className="text-xs text-ink-500">· {ago(r.createdAt)}</span>
              </span>
              <span className={`font-mono ${r.points > 0 ? "text-emerald-700" : "text-rose-700"}`}>
                {r.points > 0 ? "+" : ""}
                {r.points}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
