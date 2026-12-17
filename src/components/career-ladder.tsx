"use client";

import { useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { RANKS, useProgress } from "@/lib/progress";

/** The eight ranks as a climb, with the learner's position and the moment they become an architect. */
export function CareerLadder({ compact = false }: { compact?: boolean }) {
  const p = useProgress();
  const reduce = useReducedMotion();
  return (
    <ol className="relative space-y-3">
      <span aria-hidden className="absolute bottom-6 left-[19px] top-6 w-0.5 bg-ink-100" />
      <m.span
        aria-hidden
        className="absolute left-[19px] top-6 w-0.5 origin-top bg-brand-600"
        initial={reduce ? false : { scaleY: 0 }}
        whileInView={{ scaleY: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1 }}
        style={{ height: `calc(${(p.rankIndex / (RANKS.length - 1)) * 100}% - 48px * ${p.rankIndex / (RANKS.length - 1)})` }}
      />
      {RANKS.map((r, i) => {
        const reached = i <= p.rankIndex;
        const current = i === p.rankIndex;
        const architect = r.name === "Solution Architect";
        return (
          <m.li
            key={r.name}
            className="relative flex items-start gap-4"
            initial={reduce ? false : { opacity: 0, x: -12 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.06 }}
          >
            <span
              className={`relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 text-sm font-bold ${
                current
                  ? "border-brand-600 bg-brand-600 text-white ring-4 ring-brand-100"
                  : reached
                    ? "border-brand-600 bg-white text-brand-700"
                    : architect
                      ? "border-gold-500 bg-gold-100 text-gold-600"
                      : "border-ink-200 bg-white text-ink-500"
              }`}
            >
              {i + 1}
            </span>
            <div className={`flex-1 rounded-xl border px-4 py-3 ${current ? "border-brand-200 bg-brand-50" : architect ? "border-gold-400/60 bg-gold-100/40" : "border-ink-100 bg-white"}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-ink-900">{r.name}</span>
                {current && <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">You are here</span>}
                {architect && <span className="rounded-full bg-gold-500 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">Architect milestone</span>}
                <span className="ml-auto text-xs tabular-nums text-ink-500">{r.xp.toLocaleString()} XP</span>
              </div>
              {!compact && <p className="mt-0.5 text-sm text-ink-500">{r.blurb}</p>}
            </div>
          </m.li>
        );
      })}
    </ol>
  );
}
