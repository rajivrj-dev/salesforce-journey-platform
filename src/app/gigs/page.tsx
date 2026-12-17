import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { CommunityTabs } from "@/components/gigs/community-tabs";
import { isDbConfigured } from "@/db";
import { currentUserId } from "@/lib/auth";
import { ago } from "@/lib/community-rules";
import { budgetText, gigSizes, proposalStatusLabel, safetyNote, sizeLabel } from "@/lib/gig-rules";
import { listGigs, myGigActivity, type GigCard } from "@/lib/gig-store";
import { LogoLoader } from "@/components/logo-loader";

export const metadata: Metadata = { title: "Gigs" };

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default function GigsPage({ searchParams }: { searchParams: Search }) {
  return (
    <div className="mx-auto max-w-6xl">
      <Suspense fallback={<LogoLoader size="section" className="min-h-64" />}>
        <Board searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Board({ searchParams }: { searchParams: Search }) {
  await connection();
  const viewerId = await currentUserId();
  if (!isDbConfigured() || !viewerId) return <p className="text-ink-500">Sign in to see gigs.</p>;
  const sp = await searchParams;
  const q = one(sp.q);
  const skill = one(sp.skill);
  const size = one(sp.size);
  const page = Math.max(1, Number.parseInt(one(sp.page) || "1", 10) || 1);
  const [{ items, total, pages }, activity] = await Promise.all([listGigs({ q, skill, size, page }), myGigActivity(viewerId)]);
  const href = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: q || undefined, skill: skill || undefined, size: size || undefined, ...over })) if (v) p.set(k, v);
    const s = p.toString();
    return `/gigs${s ? `?${s}` : ""}`;
  };
  const hasActivity = activity.mine.length + activity.applied.length > 0;

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="min-w-0 space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Gigs</h1>
            <p className="mt-1 text-ink-500">Paid Salesforce work, small to large. Apply with a proposal and talk it through in private.</p>
          </div>
          <Link href="/gigs/new" className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700">
            Post a gig
          </Link>
        </header>
        <CommunityTabs active="gigs" />

        <form action="/gigs" className="flex flex-wrap items-center gap-2">
          <label htmlFor="gig-q" className="sr-only">Search gigs</label>
          <input id="gig-q" name="q" defaultValue={q} placeholder="Search gigs" className="w-64 max-w-full rounded-full border border-ink-200 bg-white px-4 py-1.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
          {skill && <input type="hidden" name="skill" value={skill} />}
          <div className="flex rounded-full bg-ink-50 p-0.5 text-xs font-medium">
            {[{ id: "", label: "Any size" }, ...gigSizes].map((s) => (
              <Link key={s.id || "any"} href={href({ size: s.id || undefined, page: undefined })} className={`rounded-full px-3 py-1 ${size === s.id ? "bg-white text-ink-900 shadow-sm" : "text-ink-500 hover:text-ink-900"}`}>
                {s.label}
              </Link>
            ))}
          </div>
          {(q || skill || size) && <Link href="/gigs" className="text-xs text-brand-700 hover:underline">Clear</Link>}
        </form>

        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-ink-200 bg-white px-6 py-12 text-center">
            <p className="font-display text-lg font-semibold">{q || skill || size ? "No gigs match those filters." : "No open gigs yet."}</p>
            <p className="mt-1 text-sm text-ink-500">Need help on a Salesforce project? Post it and members with proven skills will send proposals.</p>
            <Link href="/gigs/new" className="mt-4 inline-block rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700">Post the first gig</Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {items.map((g) => (
              <li key={g.id}><Card g={g} skillHref={(s) => href({ skill: s, page: undefined })} /></li>
            ))}
          </ul>
        )}
        {pages > 1 && (
          <nav className="flex items-center justify-between text-sm" aria-label="Pages">
            {page > 1 ? <Link href={href({ page: String(page - 1) })} className="text-brand-700 hover:underline">← Newer</Link> : <span />}
            <span className="text-ink-500">Page {page} of {pages} · {total} gigs</span>
            {page < pages ? <Link href={href({ page: String(page + 1) })} className="text-brand-700 hover:underline">Older →</Link> : <span />}
          </nav>
        )}
      </div>

      <aside className="space-y-6 text-sm lg:pt-16">
        {hasActivity && (
          <section className="rounded-xl border border-ink-100 bg-white p-4">
            <h2 className="font-semibold">Your activity</h2>
            {activity.mine.length > 0 && (
              <>
                <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-ink-500">Your gigs</p>
                <ul className="mt-1 space-y-1.5">
                  {activity.mine.map((g) => (
                    <li key={g.id} className="flex items-center justify-between gap-2">
                      <Link href={`/gigs/${g.id}`} className="truncate text-ink-900 hover:text-brand-700">{g.title}</Link>
                      <span className="shrink-0 text-xs text-ink-500">
                        {g.status === "closed" ? "Closed" : `${g.proposals} proposals`}
                        {g.unread > 0 && <span className="ml-1.5 rounded-full bg-brand-600 px-1.5 text-[10px] font-semibold text-white">{g.unread}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {activity.applied.length > 0 && (
              <>
                <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-ink-500">Your proposals</p>
                <ul className="mt-1 space-y-1.5">
                  {activity.applied.map((a) => (
                    <li key={a.gigId} className="flex items-center justify-between gap-2">
                      <Link href={`/gigs/${a.gigId}`} className="truncate text-ink-900 hover:text-brand-700">{a.title}</Link>
                      <span className="shrink-0 text-xs text-ink-500">
                        {proposalStatusLabel[a.status]}
                        {a.unread > 0 && <span className="ml-1.5 rounded-full bg-brand-600 px-1.5 text-[10px] font-semibold text-white">{a.unread}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        )}
        <section className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-ink-700">
          <h2 className="font-semibold">Stay safe</h2>
          <p className="mt-1">{safetyNote}</p>
        </section>
      </aside>
    </div>
  );
}

function Card({ g, skillHref }: { g: GigCard; skillHref: (s: string) => string }) {
  return (
    <article className="group rounded-xl border border-ink-100 bg-white p-5 transition hover:border-brand-200 hover:shadow-sm">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-brand-50 px-2.5 py-0.5 font-semibold text-brand-700">{sizeLabel(g.size)}</span>
        <span className="font-mono font-semibold text-ink-900">{budgetText(g.budgetMin, g.budgetMax, g.budgetType)}</span>
        <span className="text-ink-500">· {g.location}</span>
        <span className="ml-auto text-ink-500">{g.proposalCount} {g.proposalCount === 1 ? "proposal" : "proposals"} · {ago(g.createdAt)}</span>
      </div>
      <h2 className="mt-2 font-sans text-lg font-semibold leading-snug">
        <Link href={`/gigs/${g.id}`} className="text-ink-900 group-hover:text-brand-700">{g.title}</Link>
      </h2>
      <p className="mt-1 line-clamp-2 text-sm text-ink-500">{g.excerpt}</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {g.skills.map((s) => (
            <Link key={s} href={skillHref(s)} className="rounded-md bg-ink-50 px-2 py-0.5 text-xs font-medium text-ink-700 hover:bg-brand-50 hover:text-brand-700">{s}</Link>
          ))}
        </div>
        <Link href={`/members/${g.owner.id}`} className="text-xs text-ink-500 hover:text-brand-700">Posted by {g.owner.name}</Link>
      </div>
    </article>
  );
}
