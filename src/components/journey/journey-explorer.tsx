"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { JourneyLevel } from "./types";
import { useProgress } from "@/lib/progress";
import { nextRankHint } from "@/lib/gamification";

const CampusScene = dynamic(() => import("./campus-scene"), {
  ssr: false,
  loading: () => <SceneSkeleton />,
});

function SceneSkeleton() {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="h-24 w-24 animate-pulse rounded-full bg-brand-200 blur-xl" />
      <span className="sr-only">Loading 3D campus</span>
    </div>
  );
}

const subscribeMotion = (cb: () => void) => {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const getMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}
const noop = () => () => {};

export default function JourneyExplorer({ levels }: { levels: JourneyLevel[] }) {
  const reducedMotion = useSyncExternalStore(subscribeMotion, getMotion, () => false);
  const webgl = useSyncExternalStore(noop, hasWebGL, () => true);
  const [flat, setFlat] = useState(false);

  const [selected, setSelected] = useState<string | null>(null);
  const sel = levels.find((l) => l.slug === selected) ?? null;
  const show3D = webgl && !flat;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const p = useProgress();
  // "You are here" = first open level that still has an unfinished module.
  const current =
    levels.find((l) => l.status === "available" && l.modules.some((m) => !p.isDone(`module:${m.slug}`)))?.slug ??
    levels.find((l) => l.status === "available")?.slug ??
    levels[0].slug;

  return (
    <div className="relative -mx-6 -my-10 overflow-hidden bg-white text-ink-900 shadow-sm sm:mx-0 sm:my-0 sm:rounded-2xl sm:ring-1 sm:ring-ink-100">
      {/* HUD */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-b border-ink-100 bg-white/80 px-5 py-3 backdrop-blur">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-brand-600">GlobalMart campus</p>
          <h1 className="text-xl font-semibold text-ink-900">Your Salesforce career</h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="w-48">
            <div className="flex justify-between text-[11px] text-ink-500">
              <span className="font-semibold text-ink-900">{p.rank.name}</span>
              <span title={nextRankHint(p)}>
                {p.examGate !== null ? `🔒 Level ${p.examGate} exam` : `${p.xp} / ${p.next?.xp ?? p.xp} XP`}
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-ink-100">
              <div className={`h-full rounded-full transition-[width] duration-700 ${p.examGate !== null ? "bg-gold-500" : "bg-gradient-to-r from-brand-600 to-gold-400"}`} style={{ width: `${p.toNext * 100}%` }} />
            </div>
          </div>
          {webgl && (
            <button
              onClick={() => setFlat((f) => !f)}
              className="rounded-full border border-ink-200 px-3 py-1.5 text-xs font-medium hover:bg-ink-50"
              aria-pressed={flat}
            >
              {flat ? "3D view" : "Flat view"}
            </button>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr_340px]">
        {/* Scene or flat map */}
        <div className="relative h-[460px] sm:h-[560px]" aria-hidden={show3D ? true : undefined}>
          {show3D ? (
            <CampusScene levels={levels} selected={selected} current={current} onSelect={setSelected} reducedMotion={reducedMotion} />
          ) : (
            <FlatMap levels={levels} selected={selected} current={current} onSelect={setSelected} />
          )}
          {show3D && (
            <p className="pointer-events-none absolute bottom-3 left-4 text-[11px] text-ink-500">
              Drag to look around. Click a building to open it.
            </p>
          )}
        </div>

        {/* Side panel: always real HTML, so keyboard and screen-reader users get the same map */}
        <aside className="border-t border-ink-100 bg-ink-50/60 p-5 lg:border-l lg:border-t-0">
          {sel ? (
            <LevelPanel level={sel} onBack={() => setSelected(null)} />
          ) : (
            <nav aria-label="Levels">
              <p className="mb-3 text-sm text-ink-500">Pick a building, or choose a level:</p>
              <ol className="space-y-1.5">
                {levels.map((l) => (
                  <li key={l.slug}>
                    <button
                      onClick={() => setSelected(l.slug)}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
                    >
                      <span
                        className={`grid h-7 w-7 shrink-0 place-items-center rounded-md font-mono text-xs ${
                          l.status === "available" ? "bg-brand-600 text-white" : "bg-ink-100 text-ink-500"
                        }`}
                      >
                        {l.number}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{l.rank}</span>
                        <span className="block truncate text-xs text-ink-500">{l.title}</span>
                      </span>
                      {l.slug === current && <span className="rounded bg-gold-100 px-1.5 py-0.5 text-[10px] font-semibold text-gold-600">You</span>}
                      {l.status !== "available" && <span className="text-[10px] text-ink-500">Locked</span>}
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
          )}
        </aside>
      </div>
    </div>
  );
}

function LevelPanel({ level, onBack }: { level: JourneyLevel; onBack: () => void }) {
  const doneIds = useProgress().done;
  const open = level.status === "available";
  return (
    <div className="animate-[panel-in_250ms_ease-out]" aria-live="polite">
      <button onClick={onBack} className="text-xs text-brand-700 hover:underline">
        ← All levels
      </button>
      <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.2em] text-brand-600">Level {level.number}</p>
      <h2 className="text-xl font-semibold">{level.title}</h2>
      <p className="mt-1 text-sm text-ink-500">{level.summary}</p>
      <p className="mt-3 text-xs text-ink-700">
        Rank earned here: <span className="font-semibold text-gold-600">{level.rank}</span>
      </p>
      {open && level.modules.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {level.modules.map((m, i) => (
            <li key={m.slug}>
              <Link
                href={`/path/${level.slug}/${m.slug}`}
                className="group block rounded-lg border border-ink-100 bg-white p-3 transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-ink-500">Module {m.number}</span>
                  <span className="text-[11px] text-ink-500">{doneIds.includes(`module:${m.slug}`) ? "✓ Done" : i === 0 ? "Start here" : "Not started"}</span>
                </div>
                <p className="font-medium group-hover:text-brand-700">{m.title}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-ink-500">{m.summary}</p>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-4 rounded-lg border border-dashed border-ink-200 p-4 text-sm text-ink-500">
          {open ? "Modules are on the way." : "This building opens when its modules are ready. Keep climbing."}
        </div>
      )}
    </div>
  );
}

/** 2D fallback with the same layout idea, for no-WebGL devices or people who prefer it. */
function FlatMap({
  levels,
  selected,
  current,
  onSelect,
}: {
  levels: JourneyLevel[];
  selected: string | null;
  current: string;
  onSelect: (s: string) => void;
}) {
  return (
    <div className="flex h-full items-end justify-center gap-2 overflow-x-auto bg-gradient-to-b from-brand-50 to-white px-6 pb-10">
      {levels.map((l, i) => {
        const open = l.status === "available";
        return (
          <button
            key={l.slug}
            onClick={() => onSelect(l.slug)}
            className="group flex shrink-0 flex-col items-center gap-2"
            aria-label={`Level ${l.number}: ${l.title}${open ? "" : " (locked)"}`}
          >
            {l.slug === current && <span className="text-gold-500">▼</span>}
            <span
              style={{ height: 60 + i * 34 }}
              className={`w-12 rounded-t-md border transition group-hover:-translate-y-1 sm:w-16 ${
                open ? "border-brand-500 bg-gradient-to-t from-brand-600 to-brand-200" : "border-ink-200 bg-ink-50"
              } ${selected === l.slug ? "ring-2 ring-gold-400" : ""}`}
            />
            <span className="font-mono text-[10px] text-ink-500">L{l.number}</span>
          </button>
        );
      })}
    </div>
  );
}
