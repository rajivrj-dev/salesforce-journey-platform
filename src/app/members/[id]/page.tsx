import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { BadgeMedallion } from "@/components/badge-medallion";
import { Markdown } from "@/components/community/markdown";
import { Avatar } from "@/components/community/ui";
import { CertChip, inr, OpenToWork } from "@/components/talent/talent-ui";
import { isDbConfigured } from "@/db";
import { currentUserId } from "@/lib/auth";
import { ago } from "@/lib/community-rules";
import { workTypes } from "@/lib/talent-rules";
import { publicProfile } from "@/lib/talent-store";
import { LogoLoader } from "@/components/logo-loader";

// Members-only and never indexed: profiles show learning history.
export const metadata: Metadata = { title: "Member profile", robots: { index: false, follow: false } };

/** Profiles live in the database, so there are no prebuilt pages (same reason as /community/p/[id]). */
export const instant = false;

export default function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LogoLoader size="section" className="min-h-64" />}>
      <Profile params={params} />
    </Suspense>
  );
}

async function Profile({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  if (!isDbConfigured()) notFound();
  const { id } = await params;
  const viewerId = await currentUserId();
  if (!viewerId) notFound();
  const p = await publicProfile(id);
  if (!p) notFound();
  const mine = viewerId === p.id;
  const types = workTypes.filter((w) => p.workTypes.includes(w.id)).map((w) => w.label);

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header className="flex flex-wrap items-start gap-5 rounded-2xl border border-ink-100 bg-white p-6 shadow-sm">
        <Avatar name={p.name} size={72} />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{p.name}</h1>
            {p.openToWork && <OpenToWork />}
          </div>
          {p.headline && <p className="text-ink-700">{p.headline}</p>}
          <p className="text-sm text-ink-500">
            {p.rank}
            {p.country && ` · ${p.country}`}
            {p.yearsExperience !== null && ` · ${p.yearsExperience} ${p.yearsExperience === 1 ? "year" : "years"} of Salesforce`}
            {` · joined ${ago(p.joinedAt)}`}
          </p>
          {(p.linkedinUrl || p.trailheadUrl) && (
            <p className="flex gap-4 text-sm">
              {p.linkedinUrl && <a href={p.linkedinUrl} target="_blank" rel="nofollow ugc noopener noreferrer" className="font-medium text-brand-700 hover:underline">LinkedIn ↗</a>}
              {p.trailheadUrl && <a href={p.trailheadUrl} target="_blank" rel="nofollow ugc noopener noreferrer" className="font-medium text-brand-700 hover:underline">Trailhead ↗</a>}
            </p>
          )}
        </div>
        {mine && (
          <Link href="/profile/edit" className="rounded-full border border-ink-200 px-4 py-2 text-sm font-medium text-ink-700 hover:bg-ink-50">
            Edit profile
          </Link>
        )}
      </header>

      {mine && !p.hasProfile && (
        <p className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-ink-700">
          This is how others see you. <Link href="/profile/edit" className="font-semibold text-brand-700 hover:underline">Add a headline and skills</Link> to appear in the Talent directory.
        </p>
      )}

      <section aria-labelledby="proven" className="space-y-3">
        <h2 id="proven" className="text-lg font-semibold">Proven on Salesforce Journey</h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              ["Community points", p.points],
              ["Accepted answers", p.accepted],
              ["Challenges solved", p.solved],
              ["Learning XP", p.xp],
            ] as const
          ).map(([label, n]) => (
            <div key={label} className="rounded-xl border border-ink-100 bg-white px-4 py-3">
              <dt className="text-xs text-ink-500">{label}</dt>
              <dd className="font-mono text-2xl font-semibold">{n}</dd>
            </div>
          ))}
        </dl>
        {p.examsPassed.length > 0 && (
          <p className="text-sm text-ink-700">
            <span className="font-semibold">Exams passed:</span> {p.examsPassed.map((e) => `Level ${e.number} ${e.title}`).join(", ")}
          </p>
        )}
        {p.badges.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {p.badges.map((b) => (
              <BadgeMedallion key={b.id} label={b.name} glyph={b.icon} tone={b.tone} earned size={40} />
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_260px]">
        <div className="space-y-8">
          {p.bio && (
            <section aria-labelledby="about">
              <h2 id="about" className="mb-2 text-lg font-semibold">About</h2>
              <Markdown>{p.bio}</Markdown>
            </section>
          )}
          <section aria-labelledby="answers">
            <h2 id="answers" className="mb-2 text-lg font-semibold">Top answers</h2>
            {p.recentAnswers.length === 0 ? (
              <p className="text-sm text-ink-500">No answers yet.</p>
            ) : (
              <ul className="divide-y divide-ink-100 rounded-xl border border-ink-100 bg-white">
                {p.recentAnswers.map((a) => (
                  <li key={a.postId} className="flex items-center gap-3 px-4 py-3 text-sm">
                    <span className={`w-10 rounded-md py-0.5 text-center font-mono text-xs font-semibold ${a.accepted ? "bg-emerald-600 text-white" : "bg-ink-50 text-ink-700"}`}>{a.score}</span>
                    <Link href={`/community/p/${a.postId}`} className="min-w-0 flex-1 truncate text-ink-900 hover:text-brand-700">
                      {a.title}
                    </Link>
                    <span className="shrink-0 text-xs text-ink-500">{ago(a.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <aside className="space-y-6 text-sm">
          {p.skills.length > 0 && (
            <section>
              <h2 className="mb-2 font-semibold">Skills</h2>
              <div className="flex flex-wrap gap-1.5">
                {p.skills.map((s) => (
                  <Link key={s} href={`/talent?skill=${encodeURIComponent(s)}`} className="rounded-md bg-ink-50 px-2 py-0.5 text-xs font-medium text-ink-700 hover:bg-brand-50 hover:text-brand-700">{s}</Link>
                ))}
              </div>
            </section>
          )}
          {p.certifications.length > 0 && (
            <section>
              <h2 className="mb-2 font-semibold">Certifications</h2>
              <div className="flex flex-wrap gap-1.5">{p.certifications.map((c) => <CertChip key={c} id={c} />)}</div>
              <p className="mt-1 text-[11px] text-ink-500">Self-reported</p>
            </section>
          )}
          {(types.length > 0 || p.rateInr) && (
            <section>
              <h2 className="mb-2 font-semibold">Available for</h2>
              {types.length > 0 && <p className="text-ink-700">{types.join(", ")}</p>}
              {p.rateInr ? <p className="mt-1 text-ink-500">From {inr(p.rateInr)} an hour</p> : null}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
