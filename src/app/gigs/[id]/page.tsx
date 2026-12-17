import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { Markdown } from "@/components/community/markdown";
import { Avatar } from "@/components/community/ui";
import { FlagGig, MessageThread, OwnerBar, ProposalControls, ProposalForm, StatusPill } from "@/components/gigs/gig-actions";
import { isDbConfigured } from "@/db";
import { currentUserId } from "@/lib/auth";
import { ago } from "@/lib/community-rules";
import { budgetText, priceText, safetyNote, sizeLabel } from "@/lib/gig-rules";
import { getGig, type ProposalView } from "@/lib/gig-store";
import { LogoLoader } from "@/components/logo-loader";

export const metadata: Metadata = { title: "Gig" };

/** Gigs live in the database, so this route has no prebuilt pages. */
export const instant = false;

type Search = Promise<Record<string, string | string[] | undefined>>;

export default function GigPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  return (
    <Suspense fallback={<LogoLoader size="section" className="min-h-64" />}>
      <Gig params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Gig({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  await connection();
  const viewerId = await currentUserId();
  if (!isDbConfigured() || !viewerId) notFound();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const selected = typeof sp.p === "string" ? sp.p : undefined;
  const g = await getGig(id, viewerId, selected);
  if (!g) notFound();
  const hourly = g.budgetType === "hourly";
  const mine = g.proposals[0];
  const current = g.proposals.find((p) => p.id === g.selected);

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header className="space-y-3 border-b border-ink-100 pb-6">
        <Link href="/gigs" className="text-sm text-brand-700 hover:underline">← Gigs</Link>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-brand-50 px-2.5 py-0.5 font-semibold text-brand-700">{sizeLabel(g.size)}</span>
          <span className="font-mono text-sm font-semibold text-ink-900">{budgetText(g.budgetMin, g.budgetMax, g.budgetType)}</span>
          <span className="text-ink-500">· {g.location} · posted {ago(g.createdAt)}</span>
          {g.status === "closed" && <span className="rounded-full bg-ink-100 px-2.5 py-0.5 font-semibold text-ink-700">Closed</span>}
          {g.hidden && <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-800">Hidden for review</span>}
        </div>
        <h1 className="text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{g.title}</h1>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href={`/members/${g.owner.id}`} className="inline-flex items-center gap-2 text-sm text-ink-700 hover:text-brand-700">
            <Avatar name={g.owner.name} size={24} /> {g.owner.name}
          </Link>
          {g.viewer.isOwner || g.viewer.isAdmin ? <OwnerBar gigId={g.id} status={g.status} /> : <FlagGig gigId={g.id} />}
        </div>
      </header>

      <Markdown>{g.description}</Markdown>
      {g.skills.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {g.skills.map((s) => (
            <Link key={s} href={`/gigs?skill=${encodeURIComponent(s)}`} className="rounded-md bg-ink-50 px-2 py-0.5 text-xs font-medium text-ink-700 hover:bg-brand-50 hover:text-brand-700">{s}</Link>
          ))}
        </div>
      )}
      <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-ink-700">{safetyNote}</p>

      {g.viewer.isOwner ? (
        <section aria-labelledby="proposals" className="space-y-4">
          <h2 id="proposals" className="text-xl font-semibold">{g.proposals.length === 0 ? "No proposals yet" : `${g.proposals.length} ${g.proposals.length === 1 ? "proposal" : "proposals"}`}</h2>
          {g.proposals.length > 0 && (
            <div className="grid gap-6 md:grid-cols-[260px_minmax(0,1fr)]">
              <ul className="space-y-2">
                {g.proposals.map((p) => (
                  <li key={p.id}>
                    <Link href={`/gigs/${g.id}?p=${p.id}`} scroll={false} className={`block rounded-xl border p-3 text-sm transition ${p.id === g.selected ? "border-brand-600 bg-brand-50/50" : "border-ink-100 bg-white hover:border-brand-200"}`}>
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-ink-900">{p.applicant.name}</span>
                        {p.unread > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-[10px] font-semibold text-white">{p.unread}</span>}
                      </span>
                      <span className="mt-1 flex items-center justify-between gap-2 text-xs text-ink-500">
                        <span className="font-mono">{priceText(p.price, hourly)}</span>
                        <StatusPill status={p.status} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              {current ? <Proposal p={current} hourly={hourly} role="owner" /> : <p className="self-center text-sm text-ink-500">Pick a proposal to read it and message the applicant.</p>}
            </div>
          )}
        </section>
      ) : mine ? (
        <section className="rounded-xl border border-ink-100 bg-white p-5 sm:p-6">
          <Proposal p={mine} hourly={hourly} role="applicant" ownerName={g.owner.name} />
        </section>
      ) : g.status === "open" && !g.hidden ? (
        <section className="rounded-xl border border-ink-100 bg-white p-5 sm:p-6">
          <ProposalForm gigId={g.id} hourly={hourly} />
        </section>
      ) : (
        <p className="text-sm text-ink-500">This gig isn&apos;t taking proposals.</p>
      )}
    </div>
  );
}

function Proposal({ p, hourly, role, ownerName }: { p: ProposalView; hourly: boolean; role: "owner" | "applicant"; ownerName?: string }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {role === "owner" ? (
            <Link href={`/members/${p.applicant.id}`} className="font-semibold text-ink-900 hover:text-brand-700">
              {p.applicant.name} <span className="font-mono text-xs font-normal text-ink-500">{p.applicant.points} pts</span>
            </Link>
          ) : (
            <p className="font-semibold text-ink-900">Your proposal</p>
          )}
          {role === "owner" && p.applicant.headline && <p className="text-sm text-ink-500">{p.applicant.headline}</p>}
          <p className="mt-1 text-sm text-ink-700">
            <span className="font-mono font-semibold">{priceText(p.price, hourly)}</span>
            {p.timeline && ` · ${p.timeline}`} · sent {ago(p.createdAt)}
          </p>
        </div>
        <StatusPill status={p.status} />
      </div>
      <Markdown>{p.note}</Markdown>
      <ProposalControls proposalId={p.id} status={p.status} role={role} />
      <div className="border-t border-ink-100 pt-4">
        <MessageThread proposalId={p.id} messages={p.messages} otherName={role === "owner" ? p.applicant.name : (ownerName ?? "the poster")} canSend={p.status !== "withdrawn"} />
      </div>
    </div>
  );
}
