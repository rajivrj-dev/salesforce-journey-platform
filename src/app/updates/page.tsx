import type { Metadata } from "next";
import { feedSources, getSalesforceFeeds, getToday } from "@/lib/feeds";
import { releaseNotes } from "@/lib/library";
import { FeedList } from "./feed-list";
import { formatDate } from "./format";
import { Sources, UpdatesBoard } from "./updates-board";

export const metadata: Metadata = {
  title: "Salesforce updates",
  description: "Upcoming Salesforce release dates, retirements, Agentforce news and certification changes, with what each means for you.",
};

export default async function UpdatesPage() {
  const [feeds, today, notes] = await Promise.all([getSalesforceFeeds(), getToday(), releaseNotes()]);
  const { release, deadlines, highlights, certUpdates, checkedAt } = notes;
  const next = release?.milestones.find((m) => m.date >= today);

  return (
    <div className="space-y-12">
      <header className="space-y-3">
        <p className="text-sm font-medium uppercase tracking-wide text-brand-700">Stay current</p>
        <h1 className="text-4xl font-semibold text-ink-900">Salesforce updates</h1>
        <p className="max-w-3xl text-ink-500">
          Salesforce ships three releases a year, and some changes switch on in your org whether you are ready or not. This page tracks
          what is coming, what it means for your role, and the latest posts from Salesforce’s official blogs.
        </p>
      </header>

      {release && (
      <section aria-labelledby="release" className="rounded-2xl border border-brand-100 bg-gradient-to-br from-brand-50 to-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="release" className="text-2xl font-semibold text-ink-900">Next release: {release.name}</h2>
          {next && (
            <p className="text-sm text-ink-700">
              Next milestone: <span className="font-semibold">{next.label}</span>, {formatDate(next.date)}
            </p>
          )}
        </div>
        <p className="mt-1 text-sm text-ink-500">{release.summary}</p>
        <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {release.milestones.map((m) => {
            const done = m.date < today;
            return (
              <li key={m.label} className={`rounded-xl border bg-white p-3 ${m === next ? "border-brand-500 shadow-sm" : "border-ink-100"} ${done ? "opacity-60" : ""}`}>
                <p className="text-sm font-semibold text-ink-900">
                  {formatDate(m.date)} {done && <span className="text-xs font-normal text-ink-500">(done)</span>}
                </p>
                <p className="mt-0.5 text-sm text-ink-700">{m.label}</p>
              </li>
            );
          })}
        </ol>
        <Sources sources={release.sources} />
      </section>
      )}

      <UpdatesBoard deadlines={deadlines} highlights={highlights} certUpdates={certUpdates} today={today} />

      <section aria-labelledby="latest">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="latest" className="text-2xl font-semibold text-ink-900">Latest from Salesforce</h2>
          <p className="text-xs text-ink-500">Pulled automatically from official RSS feeds, refreshed every few hours.</p>
        </div>
        {feeds.items.length > 0 ? (
          <div className="mt-4">
            <FeedList items={feeds.items} sources={feedSources.filter((s) => !feeds.failed.includes(s.id)).map(({ id, name }) => ({ id, name }))} />
          </div>
        ) : (
          <p className="mt-4 rounded-xl border border-ink-100 bg-white p-4 text-sm text-ink-500">
            The feeds could not be reached just now. Read them directly:{" "}
            {feedSources.map((s, i) => (
              <span key={s.id}>
                {i > 0 && ", "}
                <a href={s.home} target="_blank" rel="noreferrer" className="text-brand-700 underline">
                  {s.name}
                </a>
              </span>
            ))}
            .
          </p>
        )}
      </section>

      <footer className="border-t border-ink-100 pt-6 text-xs text-ink-500">
        Curated summaries last updated {checkedAt ? formatDate(checkedAt) : "recently"}. Salesforce can move or cancel release updates, so confirm dates in
        Setup → Release Updates and the official release notes before acting. Third-party sources are labelled; items marked “official” come
        from Salesforce.
      </footer>
    </div>
  );
}
