"use client";

import Link from "next/link";
import { useProgress } from "@/components/progress-provider";

export default function YourStanding() {
  const p = useProgress();
  if (!p.loaded) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-sky-50 p-5 dark:bg-sky-950">
      <div>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Where you stand</p>
        <p className="text-2xl font-bold">
          {p.position && p.learners ? `#${p.position} of ${p.learners}` : p.signedIn ? "Not ranked yet" : "Guest"}
        </p>
        <p className="text-sm">
          {p.rank.name} · {p.xp} XP · {p.earned.length} badges
        </p>
      </div>
      {!p.signedIn && p.authConfig?.enabled ? (
        <Link href="/login" className="rounded-md bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800">
          Sign in to get ranked
        </Link>
      ) : (
        <Link href="/profile" className="text-sm text-sky-700 underline dark:text-sky-400">
          See your badges
        </Link>
      )}
    </div>
  );
}
