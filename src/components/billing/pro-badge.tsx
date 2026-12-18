"use client";

import Link from "next/link";
import { isProLevel } from "@/lib/billing-rules";
import { showsLock, usePlan } from "@/components/billing/use-plan";

/** A small "🔒 Pro" pill on Pro content, shown only to members who don't have Pro yet. */
export function ProBadge({ level, always = false }: { level?: string; always?: boolean }) {
  const { plan } = usePlan();
  if (!showsLock(plan) || (!always && !isProLevel(level))) return null;
  return (
    <Link href="/pro" className="rounded-full bg-ink-900 px-3 py-1 text-xs font-semibold text-gold-400 hover:bg-ink-700">
      <span aria-hidden>🔒 </span>Pro
    </Link>
  );
}
