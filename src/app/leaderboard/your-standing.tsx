"use client";

import Link from "next/link";
import { useProgress } from "@/components/progress-provider";

export default function YourStanding() {
  const p = useProgress();
  if (!p.loaded) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-brand-50 p-5 dark:bg-brand-50">
      <div>
        <p className="text-sm text-ink-500 dark:text-ink-500">Where you stand</p>
        <p className="text-2xl font-bold">
          {p.position && p.learners ? `#${p.position} of ${p.learners}` : p.signedIn ? "Not ranked yet" : "Guest"}
        </p>
        <p className="text-sm">
          {p.rank.name} · {p.xp} XP · {p.earned.length} badges
        </p>
      </div>
      {!p.signedIn && p.authConfig?.enabled ? (
        <Link href="/login" className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
          Sign in to get ranked
        </Link>
      ) : (
        <Link href="/profile" className="text-sm text-brand-600 underline dark:text-brand-200">
          See your badges
        </Link>
      )}
    </div>
  );
}
