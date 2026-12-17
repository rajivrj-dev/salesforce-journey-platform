import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { isDbConfigured } from "@/db";
import { isAdmin } from "@/lib/admin";
import { currentUserId } from "@/lib/auth";
import { moderationQueue } from "@/lib/community-store";
import ModerateButtons from "./moderate-buttons";
import { LogoLoader } from "@/components/logo-loader";

export const metadata: Metadata = { title: "Moderation" };

export default function ModerationPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Moderation</h1>
        <p className="mt-1 text-ink-500">Flagged posts, answers and comments. Three flags hide an item until you decide.</p>
      </header>
      <Suspense fallback={<LogoLoader size="section" />}>
        <Queue />
      </Suspense>
    </div>
  );
}

async function Queue() {
  await connection();
  if (!isDbConfigured() || !(await isAdmin(await currentUserId()))) notFound();
  const items = await moderationQueue();
  if (!items.length) return <p className="rounded-xl border border-dashed border-ink-200 px-6 py-10 text-center text-ink-500">Nothing flagged. All clear.</p>;
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={`${i.targetType}:${i.targetId}`} className="rounded-xl border border-ink-100 bg-white p-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded bg-ink-50 px-2 py-0.5 font-semibold uppercase text-ink-700">{i.targetType}</span>
            <span className="font-semibold text-rose-700">{i.flags} {i.flags === 1 ? "flag" : "flags"}</span>
            {i.hidden && <span className="text-amber-700">Hidden</span>}
            <span className="text-ink-500">by {i.authorName}</span>
            <Link href={i.href} className="ml-auto text-brand-700 hover:underline">
              Open
            </Link>
          </div>
          <p className="mt-2 line-clamp-3 text-sm text-ink-700">{i.excerpt}</p>
          <p className="mt-1 text-xs text-ink-500">{i.reasons.join(" · ")}</p>
          <ModerateButtons targetType={i.targetType} targetId={i.targetId} />
        </li>
      ))}
    </ul>
  );
}
