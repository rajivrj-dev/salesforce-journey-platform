"use client";

import Link from "next/link";
import { useProgress } from "@/components/progress-provider";

/** Header chip: rank + XP, and sign in / profile link. */
export default function UserMenu() {
  const p = useProgress();
  if (!p.loaded) return <span className="h-8 w-28" aria-hidden />;
  return (
    <div className="flex items-center gap-3 text-sm">
      <Link href="/profile" className="flex items-center gap-2 rounded-full border border-zinc-200 px-3 py-1 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900" title="Your rank, XP and badges">
        <span className="font-medium">{p.rank.name}</span>
        <span className="font-mono text-xs text-zinc-500">{p.xp} XP</span>
        {p.position && <span className="font-mono text-xs text-amber-600">#{p.position}</span>}
      </Link>
      {p.signedIn ? (
        <Link href="/profile" className="text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white">
          {p.user?.name.split(" ")[0]}
        </Link>
      ) : (
        p.authConfig?.enabled && (
          <Link href="/login" className="rounded-md bg-sky-700 px-3 py-1 font-medium text-white hover:bg-sky-800">
            Sign in
          </Link>
        )
      )}
    </div>
  );
}
