import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { JoinCohortButton } from "@/components/cohorts/join-button";
import { isDbConfigured } from "@/db";
import { currentUserId } from "@/lib/auth";
import { cohorts, MAX_COHORTS } from "@/lib/collab-rules";
import { cohortCounts, myCohorts } from "@/lib/collab-store";

export const metadata: Metadata = { title: "Cohorts" };

export default function CohortsPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header className="max-w-3xl space-y-2">
        <Link href="/community" className="text-sm text-brand-700 hover:underline">
          ← Community
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Study cohorts</h1>
        <p className="text-ink-500">
          Learn with people aiming for the same role. Review each other&apos;s lab explanations, talk through war rooms and trade-offs, and earn Collaboration
          points for helping. Join up to {MAX_COHORTS}. Exams stay solo.
        </p>
      </header>
      <Suspense fallback={<Grid counts={null} mine={[]} signedIn={false} />}>
        <WithMembership />
      </Suspense>
    </div>
  );
}

async function WithMembership() {
  await connection();
  if (!isDbConfigured()) return <Grid counts={null} mine={[]} signedIn={false} />;
  const userId = await currentUserId();
  const [counts, mine] = await Promise.all([cohortCounts(), myCohorts(userId)]);
  return <Grid counts={counts} mine={mine} signedIn={Boolean(userId)} />;
}

function Grid({ counts, mine, signedIn }: { counts: Map<string, number> | null; mine: string[]; signedIn: boolean }) {
  return (
    <ul className="grid gap-4 md:grid-cols-3">
      {cohorts.map((c) => {
        const member = mine.includes(c.slug);
        return (
          <li key={c.slug} className={`flex flex-col rounded-2xl border bg-white p-5 ${member ? "border-brand-500 shadow-sm" : "border-ink-100"}`}>
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">{c.ranks}</p>
            <Link href={`/community/cohorts/${c.slug}`} className="mt-1 text-lg font-semibold text-ink-900 hover:text-brand-700">
              {c.name}
            </Link>
            <p className="mt-1 flex-1 text-sm text-ink-500">{c.summary}</p>
            <div className="mt-4 flex items-center justify-between gap-2">
              <span className="text-xs text-ink-500">{counts ? `${counts.get(c.slug) ?? 0} members` : ""}</span>
              {member ? (
                <Link href={`/community/cohorts/${c.slug}`} className="text-sm font-semibold text-brand-700 hover:underline">
                  Open →
                </Link>
              ) : (
                <JoinCohortButton slug={c.slug} member={false} signedIn={signedIn} />
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
