import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Avatar } from "@/components/community/ui";
import { CertChip, inr, OpenToWork } from "@/components/talent/talent-ui";
import { isDbConfigured } from "@/db";
import { currentUserId } from "@/lib/auth";
import { certifications } from "@/lib/talent-rules";
import { listTalent, myProfile, topSkills, type TalentCard } from "@/lib/talent-store";

export const metadata: Metadata = { title: "Talent" };

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default function TalentPage({ searchParams }: { searchParams: Search }) {
  return (
    <div className="mx-auto max-w-6xl">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-ink-50" />}>
        <Directory searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Directory({ searchParams }: { searchParams: Search }) {
  await connection();
  if (!isDbConfigured()) return <p className="text-ink-500">The talent directory opens once sign-in is switched on.</p>;
  const sp = await searchParams;
  const q = one(sp.q);
  const skill = one(sp.skill);
  const cert = one(sp.cert);
  const open = one(sp.open) === "1";
  const sort = one(sp.sort) === "recent" ? "recent" : "points";
  const page = Math.max(1, Number.parseInt(one(sp.page) || "1", 10) || 1);
  const viewerId = await currentUserId();
  const [{ items, total, pages }, skills, mine] = await Promise.all([
    listTalent({ q, skill, cert, open, sort, page }),
    topSkills(),
    viewerId ? myProfile(viewerId) : null,
  ]);
  const hasProfile = Boolean(mine && (mine.headline || mine.skills.length));

  const href = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { q: q || undefined, skill: skill || undefined, cert: cert || undefined, open: open ? "1" : undefined, sort: sort === "points" ? undefined : sort, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return `/talent${s ? `?${s}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Talent</h1>
          <p className="mt-1 text-ink-500">Find Salesforce people by what they&apos;ve proven here: exam passes, accepted answers and solved challenges.</p>
        </div>
        <Link href="/profile/edit" className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700">
          {hasProfile ? "Edit your profile" : "Create your profile"}
        </Link>
      </header>

      <nav className="flex gap-6 border-b border-ink-100" aria-label="Community sections">
        <Link href="/community" className="-mb-px border-b-2 border-transparent pb-2.5 text-sm font-semibold text-ink-500 hover:text-ink-900">Questions</Link>
        <Link href="/community?tab=challenges" className="-mb-px border-b-2 border-transparent pb-2.5 text-sm font-semibold text-ink-500 hover:text-ink-900">Challenges</Link>
        <span aria-current="page" className="-mb-px border-b-2 border-brand-600 pb-2.5 text-sm font-semibold text-ink-900">Talent</span>
      </nav>

      <form action="/talent" className="flex flex-wrap items-center gap-2">
        <label htmlFor="talent-q" className="sr-only">Search people</label>
        <input id="talent-q" name="q" defaultValue={q} placeholder="Search name, headline, skill or country" className="w-72 rounded-full border border-ink-200 bg-white px-4 py-1.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
        <label htmlFor="talent-cert" className="sr-only">Certification</label>
        <select id="talent-cert" name="cert" defaultValue={cert} className="max-w-full rounded-full border border-ink-200 bg-white px-3 py-1.5 text-sm text-ink-700">
          <option value="">Any certification</option>
          {certifications.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 rounded-full border border-ink-200 bg-white px-3 py-1.5 text-sm text-ink-700">
          <input type="checkbox" name="open" value="1" defaultChecked={open} className="accent-emerald-600" />
          Open to work
        </label>
        {skill && <input type="hidden" name="skill" value={skill} />}
        <button className="rounded-full bg-ink-900 px-4 py-1.5 text-sm font-semibold text-white hover:bg-ink-700">Search</button>
        {(q || skill || cert || open) && <Link href="/talent" className="text-xs text-brand-700 hover:underline">Clear</Link>}
      </form>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex rounded-full bg-ink-50 p-0.5 text-xs font-medium">
          {(["points", "recent"] as const).map((s) => (
            <Link key={s} href={href({ sort: s === "points" ? undefined : s })} className={`rounded-full px-3 py-1 ${sort === s ? "bg-white text-ink-900 shadow-sm" : "text-ink-500 hover:text-ink-900"}`}>
              {s === "points" ? "Most helpful" : "Recently updated"}
            </Link>
          ))}
        </div>
        {skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {skills.map((s) => (
              <Link key={s} href={href({ skill: s === skill ? undefined : s })} className={`rounded-md px-2 py-0.5 text-xs font-medium ${s === skill ? "bg-brand-600 text-white" : "bg-ink-50 text-ink-700 hover:bg-brand-50 hover:text-brand-700"}`}>
                {s}
              </Link>
            ))}
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-ink-200 bg-white px-6 py-12 text-center">
          <p className="font-display text-lg font-semibold">{q || skill || cert || open ? "No one matches those filters yet." : "No profiles yet."}</p>
          <p className="mt-1 text-sm text-ink-500">Profiles show your skills next to what you&apos;ve proven here. Businesses use them to find people for paid work.</p>
          <Link href="/profile/edit" className="mt-4 inline-block rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700">Create your profile</Link>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((t) => (
            <li key={t.id}><Card t={t} /></li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-between text-sm" aria-label="Pages">
          {page > 1 ? <Link href={href({ page: String(page - 1) })} className="text-brand-700 hover:underline">← Previous</Link> : <span />}
          <span className="text-ink-500">Page {page} of {pages} · {total} people</span>
          {page < pages ? <Link href={href({ page: String(page + 1) })} className="text-brand-700 hover:underline">Next →</Link> : <span />}
        </nav>
      )}
    </div>
  );
}

function Card({ t }: { t: TalentCard }) {
  return (
    <Link href={`/members/${t.id}`} className="flex h-full flex-col rounded-xl border border-ink-100 bg-white p-5 transition hover:border-brand-200 hover:shadow-sm">
      <div className="flex items-start gap-3">
        <Avatar name={t.name} size={44} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink-900">{t.name}</p>
          <p className="line-clamp-2 text-sm text-ink-500">{t.headline || t.rank}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {t.openToWork && <OpenToWork />}
        {t.certifications.slice(0, 2).map((c) => <CertChip key={c} id={c} />)}
        {t.certifications.length > 2 && <span className="text-xs text-ink-500">+{t.certifications.length - 2}</span>}
      </div>
      {t.skills.length > 0 && <p className="mt-3 line-clamp-1 text-xs text-ink-500">{t.skills.join(" · ")}</p>}
      <dl className="mt-auto grid grid-cols-3 gap-2 pt-4 text-center">
        <div className="rounded-md bg-ink-50 px-1 py-1.5"><dt className="text-[10px] uppercase tracking-wide text-ink-500">Points</dt><dd className="font-mono text-sm font-semibold">{t.points}</dd></div>
        <div className="rounded-md bg-ink-50 px-1 py-1.5"><dt className="text-[10px] uppercase tracking-wide text-ink-500">Accepted</dt><dd className="font-mono text-sm font-semibold">{t.accepted}</dd></div>
        <div className="rounded-md bg-ink-50 px-1 py-1.5"><dt className="text-[10px] uppercase tracking-wide text-ink-500">Exams</dt><dd className="font-mono text-sm font-semibold">{t.examsPassed}</dd></div>
      </dl>
      <p className="mt-2 text-xs text-ink-500">
        {t.rank}
        {t.country && ` · ${t.country}`}
        {t.rateInr ? ` · from ${inr(t.rateInr)}/hr` : ""}
      </p>
    </Link>
  );
}
