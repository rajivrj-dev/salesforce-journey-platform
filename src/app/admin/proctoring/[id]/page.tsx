import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { isDbConfigured } from "@/db";
import { isAdmin } from "@/lib/admin";
import { currentUserId } from "@/lib/auth";
import { sessionDetail } from "@/lib/proctor-store";
import { EVENT_LABELS, type ProctorEventType } from "@/lib/proctor-rules";
import { levels } from "@/content/registry";
import { gauntletTrial } from "@/content/gauntlet/catalog";
import { LogoLoader } from "@/components/logo-loader";
import ReviewActions from "./review-actions";

export const metadata: Metadata = { title: "Proctoring timeline", robots: { index: false } };

/** Dynamic and database-driven: the header reads the path, so skip instant navigation prerendering. */
export const instant = false;

type Props = { params: Promise<{ id: string }> };

export default function ProctoringDetailPage({ params }: Props) {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href="/admin/proctoring" className="text-sm font-semibold text-brand-700">← Integrity review</Link>
      <Suspense fallback={<LogoLoader size="section" />}>
        <Detail params={params} />
      </Suspense>
    </div>
  );
}

const time = (d: Date) => d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Kolkata" });
const day = (d: Date) => d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

const severityStyle: Record<string, string> = {
  strike: "bg-red-50 text-red-700",
  flag: "bg-amber-50 text-amber-800",
  info: "bg-ink-50 text-ink-500",
};

async function Detail({ params }: Props) {
  await connection();
  if (!isDbConfigured() || !(await isAdmin(await currentUserId()))) notFound();
  const d = await sessionDetail(decodeURIComponent((await params).id));
  if (!d) notFound();
  const { session: s, attempt: a, gauntlet: g } = d;
  const lvl = levels.find((l) => l.slug === a?.level);
  const pct = a?.score != null ? Math.round((a.score / a.total) * 100) : null;
  const gPct = g?.maxScore ? Math.round((g.score / g.maxScore) * 100) : 0;
  const label = g ? `Gauntlet: ${gauntletTrial(g.trial)?.title ?? g.trial}` : lvl ? `Level ${lvl.number}: ${lvl.title}` : "Exam";
  const result = g
    ? g.status === "open"
      ? "In progress"
      : `${g.status === "passed" ? "Cleared" : "Failed"} ${gPct}%`
    : a?.submittedAt
      ? a.passed
        ? `Passed ${pct}%`
        : `Failed ${pct ?? 0}%`
      : "In progress";

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-ink-100 bg-white p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">{label}</p>
        <h1 className="mt-1 text-2xl font-semibold text-ink-900">{d.userName}</h1>
        <p className="text-sm text-ink-500">{d.userEmail}</p>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          {[
            ["Status", s.status === "terminated" ? "Ended by proctor" : s.status],
            ["Result", result],
            ["Strikes / flags", `${s.strikes} / ${s.flags}`],
            ["Check-ins", String(s.heartbeats)],
            ["Started", day(s.startedAt)],
            ["Ended", s.endedAt ? day(s.endedAt) : "—"],
            ["Review", s.review ?? "Not reviewed"],
            ["Reason", s.endReason ?? "—"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-ink-50 px-3 py-2">
              <dt className="text-xs text-ink-500">{k}</dt>
              <dd className="font-medium text-ink-900">{v}</dd>
            </div>
          ))}
        </dl>
        {s.reviewNote && <p className="mt-3 text-sm text-ink-700">Note: {s.reviewNote}</p>}
      </header>

      <ReviewActions id={s.id} status={s.status} passed={g ? g.status === "passed" : Boolean(a?.passed)} review={s.review} />

      <section>
        <h2 className="text-lg font-semibold text-ink-900">Timeline</h2>
        <p className="text-sm text-ink-500">Times in IST. Check-ins every 15 seconds are left out.</p>
        <ol className="mt-3 divide-y divide-ink-100 rounded-2xl border border-ink-100 bg-white">
          {d.events.map((e) => (
            <li key={e.id} className="flex flex-wrap items-start gap-3 px-4 py-3 text-sm">
              <span className="w-20 shrink-0 font-mono text-xs tabular-nums text-ink-500">{time(e.at)}</span>
              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${severityStyle[e.severity] ?? severityStyle.info}`}>
                {e.severity}
              </span>
              <span className="min-w-0 flex-1 text-ink-900">
                {EVENT_LABELS[e.type as ProctorEventType] ?? e.type}
                {e.detail && (
                  <span className="block break-words font-mono text-xs text-ink-500">
                    {Object.entries(e.detail)
                      .map(([k, v]) => `${k}: ${v}`)
                      .join(" · ")}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
