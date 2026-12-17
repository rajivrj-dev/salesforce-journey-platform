import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { isDbConfigured } from "@/db";
import { isAdmin } from "@/lib/admin";
import { currentUserId } from "@/lib/auth";
import { reviewQueue } from "@/lib/proctor-store";
import { levels } from "@/content/registry";
import { gauntletTrial } from "@/content/gauntlet/catalog";
import { LogoLoader } from "@/components/logo-loader";

export const metadata: Metadata = { title: "Exam integrity review", robots: { index: false } };

type Props = { searchParams: Promise<{ show?: string }> };

export default function ProctoringAdminPage({ searchParams }: Props) {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Exam integrity review</h1>
        <p className="mt-1 text-ink-500">
          Proctored exam and Gauntlet attempts that were ended for leaving, or flagged for copy attempts, blocked shortcuts, developer tools or a
          silent page. Open one to see its timeline, then clear it, void the result, or excuse a terminated attempt so the learner can retry now.
        </p>
      </header>
      <Suspense fallback={<LogoLoader size="section" />}>
        <Queue searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

async function Queue({ searchParams }: Props) {
  await connection();
  if (!isDbConfigured() || !(await isAdmin(await currentUserId()))) notFound();
  const show = (await searchParams).show === "reviewed" ? "reviewed" : (await searchParams).show === "all" ? "all" : "open";
  const items = await reviewQueue(show);
  const tab = (key: string, label: string) => (
    <Link
      href={key === "open" ? "/admin/proctoring" : `/admin/proctoring?show=${key}`}
      className={`rounded-full px-4 py-1.5 text-sm font-semibold ${show === key ? "bg-ink-900 text-white" : "border border-ink-200 text-ink-700"}`}
    >
      {label}
    </Link>
  );
  return (
    <div className="space-y-4">
      <nav className="flex gap-2">
        {tab("open", "Needs review")}
        {tab("reviewed", "Reviewed")}
        {tab("all", "All")}
      </nav>
      {items.length === 0 ? (
        <p className="rounded-xl bg-ink-50 px-4 py-6 text-center text-sm text-ink-500">Nothing here. Every proctored attempt so far is clean.</p>
      ) : (
        <ul className="divide-y divide-ink-100 overflow-hidden rounded-2xl border border-ink-100 bg-white">
          {items.map((i) => {
            const lvl = levels.find((l) => l.slug === i.refLevel);
            return (
              <li key={i.id}>
                <Link href={`/admin/proctoring/${encodeURIComponent(i.id)}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-ink-50">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink-900">
                      {i.userName} <span className="font-normal text-ink-500">· {i.userEmail}</span>
                    </p>
                    <p className="text-sm text-ink-500">
                      {i.kind === "gauntlet" ? `Gauntlet: ${gauntletTrial(i.refTrial ?? "")?.title ?? "trial"}` : lvl ? `Level ${lvl.number} exam` : "Exam"} · {when(i.startedAt)}
                      {i.endReason && <> · {i.endReason}</>}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <span className={`rounded-full px-3 py-1 ${i.status === "terminated" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>
                      {i.status === "terminated" ? "Ended" : "Flagged"}
                    </span>
                    <span className="rounded-full bg-ink-50 px-3 py-1 text-ink-700">
                      {i.strikes} strike{i.strikes === 1 ? "" : "s"} · {i.flags} flag{i.flags === 1 ? "" : "s"}
                    </span>
                    {i.review && <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">{i.review}</span>}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
