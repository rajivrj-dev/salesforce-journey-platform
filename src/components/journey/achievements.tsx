"use client";

import { useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { BadgeMedallion } from "@/components/badge-medallion";
import { CareerLadder } from "@/components/career-ladder";
import { ARCHITECT_XP, badgesFor, useProgress, XP } from "@/lib/progress";

function Ring({ pct }: { pct: number }) {
  const reduce = useReducedMotion();
  const r = 54;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 140 140" className="h-40 w-40" aria-hidden>
      <circle cx="70" cy="70" r={r} fill="none" stroke="#e3e9f5" strokeWidth="12" />
      <m.circle
        cx="70"
        cy="70"
        r={r}
        fill="none"
        stroke="url(#ring)"
        strokeWidth="12"
        strokeLinecap="round"
        strokeDasharray={c}
        initial={reduce ? false : { strokeDashoffset: c }}
        animate={{ strokeDashoffset: c * (1 - pct) }}
        transition={{ duration: 1.2, ease: "easeOut" }}
        transform="rotate(-90 70 70)"
      />
      <defs>
        <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2453e0" />
          <stop offset="1" stopColor="#e09b1a" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** Path-to-Architect meter, stats, badges and the career ladder under the journey map. */
export function Achievements({ totals }: { totals: Record<"module" | "deep-dive" | "war-room" | "decision" | "scenario", number> }) {
  const p = useProgress();
  const badges = badgesFor(p);
  const rows = [
    { kind: "module" as const, label: "Modules" },
    { kind: "deep-dive" as const, label: "Deep dives" },
    { kind: "war-room" as const, label: "War rooms" },
    { kind: "decision" as const, label: "Decisions" },
    { kind: "scenario" as const, label: "Scenario sets" },
  ];
  const toArchitect = Math.max(0, ARCHITECT_XP - p.xp);

  return (
    <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_1.3fr]">
      <div className="space-y-6">
        <section className="rounded-3xl border border-ink-100 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold text-ink-900">Path to Architect</h2>
          <div className="mt-4 flex items-center gap-6">
            <div className="relative">
              <Ring pct={p.architectPct} />
              <div className="absolute inset-0 grid place-items-center text-center">
                <div>
                  <p className="font-display text-3xl font-semibold text-ink-900">{Math.round(p.architectPct * 100)}%</p>
                  <p className="text-[11px] text-ink-500">to Architect</p>
                </div>
              </div>
            </div>
            <div className="text-sm text-ink-700">
              {toArchitect > 0 ? (
                <p>
                  <span className="font-semibold text-ink-900">{toArchitect.toLocaleString()} XP</span> until you reach{" "}
                  <span className="font-semibold text-gold-600">Solution Architect</span>.
                </p>
              ) : (
                <p className="font-semibold text-gold-600">You have reached Architect. Keep going for Principal.</p>
              )}
              <p className="mt-2 text-ink-500">A war room is worth {XP["war-room"]} XP, a module {XP.module} XP, a deep dive {XP["deep-dive"]} XP.</p>
            </div>
          </div>
          <ul className="mt-6 space-y-3">
            {rows.map((r) => {
              const n = p.count(r.kind);
              const total = totals[r.kind];
              return (
                <li key={r.kind}>
                  <div className="flex justify-between text-xs text-ink-500">
                    <span className="font-medium text-ink-700">{r.label}</span>
                    <span className="tabular-nums">
                      {n} / {total}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-100">
                    <div className="h-full rounded-full bg-brand-600 transition-[width] duration-700" style={{ width: `${total ? (n / total) * 100 : 0}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="rounded-3xl border border-ink-100 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold text-ink-900">Badges</h2>
          <ul className="mt-4 grid grid-cols-3 gap-4">
            {badges.map((b) => (
              <li key={b.id} className="flex flex-col items-center text-center">
                <BadgeMedallion label={b.name} earned={b.earned} tone={b.tone} glyph={b.icon} />
                <p className={`mt-2 text-xs font-semibold ${b.earned ? "text-ink-900" : "text-ink-500"}`}>{b.name}</p>
                <p className="text-[11px] text-ink-500">{b.desc}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="rounded-3xl border border-ink-100 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-semibold text-ink-900">Career ladder</h2>
        <p className="mb-5 mt-1 text-sm text-ink-500">Each rank is a real job title. Solution Architect is where you start designing, not just building.</p>
        <CareerLadder />
      </section>
    </div>
  );
}
