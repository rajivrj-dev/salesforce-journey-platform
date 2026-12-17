import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { DifficultyPill, TagChip, Byline } from "@/components/community/ui";
import { isDbConfigured } from "@/db";
import { isAdmin } from "@/lib/admin";
import { currentUserId } from "@/lib/auth";
import { ago, REP } from "@/lib/community-rules";
import { communityLeaderboard, listPosts, popularTags, type FeedItem } from "@/lib/community-store";

export const metadata: Metadata = { title: "Community" };

type Search = Promise<Record<string, string | string[] | undefined>>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default function CommunityPage({ searchParams }: { searchParams: Search }) {
  return (
    <div className="mx-auto max-w-6xl">
      <Suspense fallback={<FeedSkeleton />}>
        <Feed searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function FeedSkeleton() {
  return (
    <div className="space-y-3" aria-busy>
      <div className="h-10 w-64 animate-pulse rounded bg-ink-100" />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-24 animate-pulse rounded-xl bg-ink-50" />
      ))}
    </div>
  );
}

async function Feed({ searchParams }: { searchParams: Search }) {
  await connection();
  if (!isDbConfigured()) return <p className="text-ink-500">The community opens once sign-in is switched on.</p>;
  const sp = await searchParams;
  const kind = one(sp.tab) === "challenges" ? "challenge" : "question";
  const sort = ["active", "new", "unanswered", "top"].includes(one(sp.sort)) ? one(sp.sort) : "active";
  const tag = one(sp.tag);
  const q = one(sp.q);
  const page = Math.max(1, Number.parseInt(one(sp.page) || "1", 10) || 1);

  const [{ items, total, pages }, tags, admin, top] = await Promise.all([
    listPosts({ kind, sort: kind === "challenge" && sort === "unanswered" ? "active" : sort, tag, q, page }),
    popularTags(kind),
    currentUserId().then(isAdmin),
    communityLeaderboard(5),
  ]);

  const href = (over: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const merged = { tab: kind === "challenge" ? "challenges" : undefined, sort: sort === "active" ? undefined : sort, tag: tag || undefined, q: q || undefined, ...over };
    for (const [k, v] of Object.entries(merged)) if (v !== undefined && v !== "" && !(k === "page" && Number(v) === 1)) p.set(k, String(v));
    const s = p.toString();
    return `/community${s ? `?${s}` : ""}`;
  };

  const sorts = kind === "question" ? ["active", "new", "unanswered", "top"] : ["active", "new", "top"];
  const sortLabel: Record<string, string> = { active: "Active", new: "Newest", unanswered: "Unanswered", top: "Top" };

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div className="min-w-0 space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Community</h1>
            <p className="mt-1 text-ink-500">Ask, answer and solve real Salesforce problems with people around the world.</p>
          </div>
          <div className="flex items-center gap-3">
          <Link href="/community/cohorts" className="text-sm text-ink-500 hover:text-ink-900 hover:underline">
            Cohorts
          </Link>
          <Link href="/community/guidelines" className="text-sm text-ink-500 hover:text-ink-900 hover:underline">
            Rules
          </Link>
          {admin && (
            <Link href="/community/moderation" className="text-sm text-ink-500 hover:text-ink-900 hover:underline">
              Moderation
            </Link>
          )}
          {kind === "question" ? (
            <Link href="/community/ask" className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700">
              Ask a question
            </Link>
          ) : admin ? (
            <Link href="/community/ask?kind=challenge" className="rounded-full bg-gold-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-gold-600">
              New challenge
            </Link>
          ) : null}
          </div>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100">
          <nav className="flex gap-6" aria-label="Community sections">
            {(
              [
                ["question", "Questions", href({ tab: undefined, sort: undefined, tag: undefined, page: undefined })],
                ["challenge", "Challenges", href({ tab: "challenges", sort: undefined, tag: undefined, page: undefined })],
              ] as const
            ).map(([k, label, to]) => (
              <Link
                key={k}
                href={to}
                aria-current={kind === k ? "page" : undefined}
                className={`-mb-px border-b-2 pb-2.5 text-sm font-semibold transition ${kind === k ? "border-brand-600 text-ink-900" : "border-transparent text-ink-500 hover:text-ink-900"}`}
              >
                {label}
              </Link>
            ))}
            {(
              [
                ["/talent", "Talent"],
                ["/gigs", "Gigs"],
              ] as const
            ).map(([to, label]) => (
              <Link key={to} href={to} className="-mb-px border-b-2 border-transparent pb-2.5 text-sm font-semibold text-ink-500 transition hover:text-ink-900">
                {label}
              </Link>
            ))}
          </nav>
          <form action="/community" className="mb-2 flex items-center">
            {kind === "challenge" && <input type="hidden" name="tab" value="challenges" />}
            <label htmlFor="community-search" className="sr-only">
              Search
            </label>
            <input
              id="community-search"
              name="q"
              defaultValue={q}
              placeholder={kind === "question" ? "Search questions" : "Search challenges"}
              className="w-56 rounded-full border border-ink-200 bg-white px-4 py-1.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
          </form>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex rounded-full bg-ink-50 p-0.5 text-xs font-medium">
            {sorts.map((s) => (
              <Link
                key={s}
                href={href({ sort: s === "active" ? undefined : s, page: undefined })}
                className={`rounded-full px-3 py-1 ${sort === s ? "bg-white text-ink-900 shadow-sm" : "text-ink-500 hover:text-ink-900"}`}
              >
                {sortLabel[s]}
              </Link>
            ))}
          </div>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <TagChip key={t} tag={t} active={t === tag} challenges={kind === "challenge"} />
              ))}
            </div>
          )}
          {(tag || q) && (
            <Link href={href({ tag: undefined, q: undefined, page: undefined })} className="text-xs text-brand-700 hover:underline">
              Clear filters
            </Link>
          )}
        </div>

        {items.length === 0 ? (
          <Empty kind={kind} filtered={Boolean(tag || q || sort === "unanswered")} admin={admin} />
        ) : (
          <ul className="space-y-3">
            {items.map((item) => (
              <li key={item.id}>{kind === "question" ? <QuestionCard item={item} /> : <ChallengeCard item={item} />}</li>
            ))}
          </ul>
        )}

        {pages > 1 && (
          <nav className="flex items-center justify-between text-sm" aria-label="Pages">
            {page > 1 ? <Link href={href({ page: page - 1 })} className="text-brand-700 hover:underline">← Newer</Link> : <span />}
            <span className="text-ink-500">
              Page {page} of {pages} · {total} {kind === "question" ? "questions" : "challenges"}
            </span>
            {page < pages ? <Link href={href({ page: page + 1 })} className="text-brand-700 hover:underline">Older →</Link> : <span />}
          </nav>
        )}
      </div>

      <aside className="space-y-6 text-sm lg:pt-16">
        <section className="rounded-xl border border-ink-100 bg-white p-4">
          <h2 className="font-semibold">How points work</h2>
          <ul className="mt-2 space-y-1 text-ink-500">
            <li className="flex justify-between"><span>Answer upvoted</span><span className="font-mono text-ink-900">+{REP.answer_upvoted}</span></li>
            <li className="flex justify-between"><span>Answer accepted</span><span className="font-mono text-ink-900">+{REP.answer_accepted}</span></li>
            <li className="flex justify-between"><span>Question upvoted</span><span className="font-mono text-ink-900">+{REP.question_upvoted}</span></li>
            <li className="flex justify-between"><span>Challenge solved</span><span className="font-mono text-ink-900">+50 to +400</span></li>
          </ul>
        </section>
        {top.length > 0 && (
          <section className="rounded-xl border border-ink-100 bg-white p-4">
            <h2 className="font-semibold">Top helpers</h2>
            <ol className="mt-2 space-y-1.5">
              {top.map((r) => (
                <li key={r.userId} className="flex items-center justify-between gap-2">
                  <span className="truncate">
                    <span className="mr-2 font-mono text-xs text-ink-500">#{r.position}</span>
                    {r.name}
                  </span>
                  <span className="font-mono text-xs text-ink-900">{r.points}</span>
                </li>
              ))}
            </ol>
            <Link href="/leaderboard?board=community" className="mt-3 block text-xs font-medium text-brand-700 hover:underline">
              Full community ranking →
            </Link>
          </section>
        )}
      </aside>
    </div>
  );
}

function Stat({ value, label, tone = "plain" }: { value: number; label: string; tone?: "plain" | "solved" | "answered" }) {
  const cls =
    tone === "solved" ? "bg-emerald-600 text-white" : tone === "answered" ? "ring-1 ring-emerald-600 text-emerald-700" : "text-ink-500";
  return (
    <div className={`flex w-16 flex-col items-center rounded-md px-1 py-1 ${cls}`}>
      <span className="font-mono text-sm font-semibold">{value}</span>
      <span className="text-[10px] uppercase tracking-wide">{label}</span>
    </div>
  );
}

function QuestionCard({ item }: { item: FeedItem }) {
  return (
    <article className="group flex gap-4 rounded-xl border border-ink-100 bg-white p-4 transition hover:border-brand-200 hover:shadow-sm">
      <div className="hidden shrink-0 flex-col gap-1.5 sm:flex">
        <Stat value={item.score} label="votes" />
        <Stat value={item.answerCount} label={item.answerCount === 1 ? "answer" : "answers"} tone={item.solved ? "solved" : item.answerCount ? "answered" : "plain"} />
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="font-sans text-base font-semibold leading-snug">
          <Link href={`/community/p/${item.id}`} className="text-ink-900 group-hover:text-brand-700">
            {item.solved && <span className="mr-1.5 text-emerald-600" aria-label="Solved">✓</span>}
            {item.title}
          </Link>
        </h2>
        {item.excerpt && <p className="mt-1 line-clamp-2 text-sm text-ink-500">{item.excerpt}</p>}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {item.tags.map((t) => (
              <TagChip key={t} tag={t} />
            ))}
          </div>
          <Byline userId={item.author.id} name={item.author.name} points={item.author.points} when={ago(item.lastActivityAt)} />
        </div>
        <p className="mt-2 text-xs text-ink-500 sm:hidden">
          {item.score} votes · {item.answerCount} answers
        </p>
      </div>
    </article>
  );
}

function ChallengeCard({ item }: { item: FeedItem }) {
  return (
    <article className="group rounded-xl border border-ink-100 bg-white p-5 transition hover:border-gold-400 hover:shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        {item.difficulty && <DifficultyPill difficulty={item.difficulty} points={item.points} />}
        {item.status === "closed" && <span className="rounded-full bg-ink-100 px-2.5 py-0.5 text-xs font-semibold text-ink-700">Closed</span>}
        <span className="ml-auto text-xs text-ink-500">
          {item.answerCount} {item.answerCount === 1 ? "solution" : "solutions"} submitted
        </span>
      </div>
      <h2 className="mt-3 font-sans text-lg font-semibold leading-snug">
        <Link href={`/community/p/${item.id}`} className="text-ink-900 group-hover:text-brand-700">
          {item.title}
        </Link>
      </h2>
      {item.excerpt && <p className="mt-1 line-clamp-2 text-sm text-ink-500">{item.excerpt}</p>}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {item.tags.map((t) => (
          <TagChip key={t} tag={t} challenges />
        ))}
      </div>
    </article>
  );
}

function Empty({ kind, filtered, admin }: { kind: "question" | "challenge"; filtered: boolean; admin: boolean }) {
  return (
    <div className="rounded-xl border border-dashed border-ink-200 bg-white px-6 py-12 text-center">
      <p className="font-display text-lg font-semibold">
        {filtered ? "Nothing matches those filters." : kind === "question" ? "No questions yet." : "No challenges yet."}
      </p>
      <p className="mt-1 text-sm text-ink-500">
        {filtered
          ? "Try another tag or clear the search."
          : kind === "question"
            ? "Stuck on a trigger, a flow or an integration? Ask, and the community will help."
            : admin
              ? "Set the first challenge: a real problem, with points by difficulty."
              : "Challenges are on their way. Each one earns 50 to 400 points."}
      </p>
      {!filtered && kind === "question" && (
        <Link href="/community/ask" className="mt-4 inline-block rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700">
          Ask the first question
        </Link>
      )}
    </div>
  );
}
