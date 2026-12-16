"use client";

import Link from "next/link";
import { useProgress } from "@/components/progress-provider";
import { kindLabel, parseActivity, xpFor } from "@/lib/gamification";

/** "Mark as complete" at the end of a lesson, war room, decision or scenario set. Awards XP. */
export default function CompleteButton({ id }: { id: string }) {
  const p = useProgress();
  const parsed = parseActivity(id);
  if (!parsed) return null;
  const done = p.isDone(id);
  const label = kindLabel[parsed.kind].toLowerCase();
  return (
    <div className="not-prose mt-10 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-zinc-50 p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div>
        <p className="font-semibold">{done ? `You finished this ${label}` : `Finished this ${label}?`}</p>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {done ? `+${xpFor(id)} XP earned. ` : `Earn ${xpFor(id)} XP toward your next rank. `}
          {p.loaded && !p.signedIn && p.authConfig?.enabled && (
            <>
              <Link href="/login" className="text-sky-700 underline dark:text-sky-400">
                Sign in
              </Link>{" "}
              to keep it and appear on the leaderboard.
            </>
          )}
        </p>
      </div>
      {done ? (
        <button onClick={() => p.markUndone(id)} className="rounded-md border border-zinc-300 px-4 py-2 text-sm hover:bg-white dark:border-zinc-700 dark:hover:bg-zinc-800">
          ✓ Completed (undo)
        </button>
      ) : (
        <button onClick={() => p.markDone(id, parsed.kind)} disabled={!p.loaded} className="rounded-md bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-50">
          Mark as complete
        </button>
      )}
    </div>
  );
}
