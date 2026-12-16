"use client";

import Link from "next/link";
import { useProgress } from "@/components/progress-provider";

/** Header account link: "Sign in" for guests, first name (to the profile) when signed in. */
export default function UserMenu() {
  const p = useProgress();
  if (!p.loaded) return null;
  if (p.signedIn)
    return (
      <Link href="/profile" className="flex items-center gap-2 text-sm text-ink-500 hover:text-ink-900" title={`${p.user?.name}: profile and badges`}>
        <span className="grid h-7 w-7 place-items-center rounded-full bg-brand-600 text-xs font-semibold text-white">
          {p.user?.name.slice(0, 1).toUpperCase()}
        </span>
      </Link>
    );
  if (!p.authConfig?.enabled) return null;
  return (
    <Link href="/login" className="rounded-full bg-brand-600 px-4 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700">
      Sign in
    </Link>
  );
}
