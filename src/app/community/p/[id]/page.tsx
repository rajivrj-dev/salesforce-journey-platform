import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { AnswerForm } from "@/components/community/answer-form";
import { ChallengeStatusButton } from "@/components/community/challenge-admin";
import { Entry } from "@/components/community/entry";
import { DifficultyPill, TagChip } from "@/components/community/ui";
import { isDbConfigured } from "@/db";
import { currentUserId } from "@/lib/auth";
import { getPost } from "@/lib/community-store";
import { LogoLoader } from "@/components/logo-loader";

export const metadata: Metadata = { title: "Community" };

/**
 * Posts live in the database, so this route has no prebuilt pages; the header's usePathname()
 * then needs the request. Allow the route to block on it rather than reworking the shared header.
 */
export const instant = false;

export default function PostPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LogoLoader size="section" className="min-h-64" />}>
      <PostThread params={params} />
    </Suspense>
  );
}

async function PostThread({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  if (!isDbConfigured()) notFound();
  const { id } = await params;
  const viewerId = await currentUserId();
  const p = await getPost(id, viewerId);
  if (!p) notFound();
  const challenge = p.kind === "challenge";
  const count = p.answers.length + p.hiddenSolutions;
  const canAnswer = Boolean(viewerId) && !p.hidden && (!challenge || (p.status !== "closed" && !p.viewer.hasSolution));

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-3 border-b border-ink-100 pb-6">
        <Link href={challenge ? "/community?tab=challenges" : "/community"} className="text-sm text-brand-700 hover:underline">
          ← {challenge ? "Challenges" : "Questions"}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {challenge && p.difficulty && <DifficultyPill difficulty={p.difficulty} points={p.points} />}
          {p.status === "solved" && <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-semibold text-white">Solved</span>}
          {p.status === "closed" && <span className="rounded-full bg-ink-100 px-2.5 py-0.5 text-xs font-semibold text-ink-700">Closed: all solutions visible</span>}
          {challenge && p.viewer.solved && <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-semibold text-gold-600">You solved this</span>}
          {challenge && p.viewer.isAdmin && <span className="ml-auto"><ChallengeStatusButton postId={p.id} status={p.status} /></span>}
        </div>
        <h1 className="text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{p.title}</h1>
        <div className="flex flex-wrap gap-1.5">
          {p.tags.map((t) => (
            <TagChip key={t} tag={t} challenges={challenge} />
          ))}
        </div>
      </header>

      <Entry kind="post" item={p} post={p} viewer={p.viewer} />

      <section aria-labelledby="answers" className="space-y-6">
        <h2 id="answers" className="text-xl font-semibold">
          {count === 0 ? (challenge ? "No solutions yet" : "No answers yet") : `${count} ${challenge ? (count === 1 ? "solution" : "solutions") : count === 1 ? "answer" : "answers"}`}
        </h2>
        {challenge && p.hiddenSolutions > 0 && (
          <p className="rounded-lg bg-ink-50 px-4 py-3 text-sm text-ink-700">
            🔒 {p.hiddenSolutions} {p.hiddenSolutions === 1 ? "solution is" : "solutions are"} private until the challenge closes, so nobody can copy a winning answer.
          </p>
        )}
        <div className="space-y-8 divide-y divide-ink-100 [&>*:not(:first-child)]:pt-8">
          {p.answers.map((a) => (
            <Entry key={a.id} kind="answer" item={a} post={p} viewer={p.viewer} />
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-ink-100 bg-white p-5 sm:p-6">
        {canAnswer ? (
          <AnswerForm postId={p.id} challenge={challenge} points={p.points} />
        ) : !viewerId ? (
          <p className="text-sm text-ink-500">
            <Link href={`/login?next=/community/p/${p.id}`} className="font-semibold text-brand-700 hover:underline">
              Sign in
            </Link>{" "}
            to answer.
          </p>
        ) : challenge && p.viewer.hasSolution ? (
          <p className="text-sm text-ink-500">You&apos;ve submitted a solution. You can edit it above until it&apos;s approved.</p>
        ) : (
          <p className="text-sm text-ink-500">This {challenge ? "challenge is closed" : "post isn't taking answers right now"}.</p>
        )}
      </section>
    </div>
  );
}
