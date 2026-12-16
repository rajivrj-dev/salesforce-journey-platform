import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { trackStyle } from "@/components/labs/track-style";
import { getLevel, labs, labTracks } from "@/content/registry";
import { isDbConfigured } from "@/db";
import { currentUserId } from "@/lib/auth";
import { ranks } from "@/lib/gamification";
import { labResults } from "@/lib/lab-store";

export const metadata: Metadata = { title: "Scenario Labs" };

const rankFor = (level: string) => ranks.find((r) => r.level === level)?.name ?? "";

export default function LabsPage() {
  return (
    <div className="space-y-12">
      <header className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-700">Scenario Labs</p>
        <h1 className="text-4xl font-semibold text-ink-900">Diagnose first. Then see what an architect sees.</h1>
        <p className="text-ink-500">
          Each lab is one GlobalMart situation with real evidence. Make your call before anything is revealed: the explanation, the failure conditions, a safer
          design and the trade-offs open only after you submit. Your first answer is final.
        </p>
      </header>
      <Suspense fallback={<Tracks results={null} />}>
        <WithResults />
      </Suspense>
    </div>
  );
}

async function WithResults() {
  await connection();
  const userId = isDbConfigured() ? await currentUserId() : null;
  return <Tracks results={userId ? await labResults(userId) : null} />;
}

function Tracks({ results }: { results: Map<string, boolean> | null }) {
  return (
    <>
      {labTracks.map((track) => {
        const style = trackStyle[track.id];
        const items = labs.filter((l) => l.track === track.id);
        const done = results ? items.filter((l) => results.has(l.slug)).length : null;
        return (
          <section key={track.id} className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="max-w-2xl space-y-1">
                <p className={`inline-flex items-center gap-2 rounded-full px-2.5 py-0.5 text-xs font-semibold ${style.chip}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                  {track.ranks}
                </p>
                <h2 className="text-2xl font-semibold text-ink-900">{track.title}</h2>
                <p className="text-sm text-ink-500">{track.summary}</p>
              </div>
              {done !== null && (
                <p className="text-sm tabular-nums text-ink-500">
                  {done} of {items.length} submitted
                </p>
              )}
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((lab) => {
                const level = getLevel(lab.level);
                const result = results?.get(lab.slug);
                return (
                  <li key={lab.slug}>
                    <Link
                      href={`/labs/${lab.slug}`}
                      className="flex h-full flex-col rounded-2xl border border-ink-100 bg-white p-5 transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-ink-500">
                        <span>
                          Level {level?.number} · {rankFor(lab.level)}
                        </span>
                        {result === undefined ? (
                          <span>{lab.minutes} min</span>
                        ) : result ? (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">Called it</span>
                        ) : (
                          <span className="rounded-full bg-ink-50 px-2 py-0.5 font-semibold text-ink-700">Submitted</span>
                        )}
                      </div>
                      <p className="mt-2 font-semibold text-ink-900">{lab.title}</p>
                      <p className="mt-1 text-sm text-ink-500">{lab.summary}</p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </>
  );
}
