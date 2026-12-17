import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { JoinCohortButton } from "@/components/cohorts/join-button";
import { getLevel } from "@/content/registry";
import { isDbConfigured } from "@/db";
import { currentUserId } from "@/lib/auth";
import { cohorts, getCohort } from "@/lib/collab-rules";
import { cohortView } from "@/lib/collab-store";
import { ago } from "@/lib/community-rules";
import { LogoLoader } from "@/components/logo-loader";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return cohorts.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: getCohort(slug)?.name ?? "Cohort" };
}

export default async function CohortPage({ params }: Props) {
  const { slug } = await params;
  const c = getCohort(slug);
  if (!c) notFound();
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header className="space-y-2">
        <Link href="/community/cohorts" className="text-sm text-brand-700 hover:underline">
          ← Cohorts
        </Link>
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">{c.ranks}</p>
        <h1 className="text-3xl font-bold tracking-tight">{c.name}</h1>
        <p className="max-w-3xl text-ink-500">{c.summary}</p>
      </header>
      <Suspense fallback={<LogoLoader size="section" className="min-h-64" />}>
        <Board slug={slug} />
      </Suspense>
    </div>
  );
}

async function Board({ slug }: { slug: string }) {
  await connection();
  if (!isDbConfigured()) return <p className="text-sm text-ink-500">Cohorts need sign-in, which is switched off in this environment.</p>;
  const userId = await currentUserId();
  const v = await cohortView(slug, userId);
  if (!v) notFound();
  const { cohort: c } = v;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_18rem]">
      <div className="space-y-8">
        <div className="flex flex-wrap items-center gap-3">
          <JoinCohortButton slug={c.slug} member={v.isMember} signedIn={Boolean(userId)} />
          <Link href={`/community/ask?tag=${c.tag}`} className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink-900 ring-1 ring-ink-200 hover:ring-brand-500">
            Ask the cohort
          </Link>
        </div>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Peer review queue</h2>
          <p className="text-sm text-ink-500">Explanations members asked the cohort to review. You can review one after submitting the same lab or war room yourself.</p>
          {v.queue.length === 0 ? (
            <p className="rounded-xl border border-dashed border-ink-200 p-4 text-sm text-ink-500">Nothing waiting. Post an explanation on a lab and ask the cohort for a review.</p>
          ) : (
            <ul className="divide-y divide-ink-100 rounded-2xl border border-ink-100 bg-white">
              {v.queue.map((q) => (
                <li key={q.answerId} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                  <div>
                    <p className="font-medium text-ink-900">{q.title}</p>
                    <p className="text-xs text-ink-500">
                      {q.mine ? "Your explanation" : q.authorName} · asked {ago(q.requestedAt)} · {q.reviews} review{q.reviews === 1 ? "" : "s"}
                    </p>
                  </div>
                  {q.canReview ? (
                    <Link href={q.href} className="font-semibold text-brand-700 hover:underline">
                      Review →
                    </Link>
                  ) : q.mine ? (
                    <Link href={q.href} className="text-ink-500 hover:underline">
                      View
                    </Link>
                  ) : (
                    <Link href={q.href.replace("#discussion", "")} className="text-xs text-ink-500 hover:underline">
                      Submit it first to review
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Labs this cohort works on</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {v.focus.map((l) => (
              <li key={l.slug}>
                <Link href={`/labs/${l.slug}`} className="block rounded-xl border border-ink-100 bg-white p-4 hover:border-brand-500">
                  <p className="text-xs text-ink-500">Level {getLevel(l.level)?.number}</p>
                  <p className="font-medium text-ink-900">{l.title}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Cohort questions</h2>
          {v.questions.length === 0 ? (
            <p className="text-sm text-ink-500">No questions yet. Ask about a war room, a trade-off or a concept that hasn&apos;t clicked.</p>
          ) : (
            <ul className="divide-y divide-ink-100 rounded-2xl border border-ink-100 bg-white">
              {v.questions.map((q) => (
                <li key={q.id} className="p-4 text-sm">
                  <Link href={`/community/p/${q.id}`} className="font-medium text-ink-900 hover:text-brand-700">
                    {q.title}
                  </Link>
                  <p className="text-xs text-ink-500">
                    {q.answerCount} answer{q.answerCount === 1 ? "" : "s"} · {ago(q.lastActivityAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <aside className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500">Members · {v.members.length}</h2>
        <p className="text-xs text-ink-500">Sorted by Collaboration points: helpful explanations, beginner-friendly answers and peer reviews. Not XP.</p>
        <ol className="space-y-1.5">
          {v.members.slice(0, 30).map((m) => (
            <li key={m.userId} className="flex justify-between rounded-lg bg-white px-3 py-2 text-sm ring-1 ring-ink-100">
              <span className="truncate text-ink-900">{m.name}</span>
              <span className="font-mono text-emerald-700">{m.collab}</span>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
