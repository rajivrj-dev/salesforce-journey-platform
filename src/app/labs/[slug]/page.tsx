import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { DiscussionPanel } from "@/components/discussions/discussion-panel";
import { RichText } from "@/components/exams/rich-text";
import { Evidence } from "@/components/labs/evidence";
import { LabReveal } from "@/components/labs/reveal";
import { LabSubmitForm } from "@/components/labs/submit-form";
import { trackStyle } from "@/components/labs/track-style";
import { getLevel, labs } from "@/content/registry";
import { isDbConfigured } from "@/db";
import { currentUserId } from "@/lib/auth";
import { ranks } from "@/lib/gamification";
import { getLab, publicLab } from "@/lib/lab-bank";
import { getLabAttempt, labChoiceCounts, REASONING_MAX } from "@/lib/lab-store";
import { LogoLoader } from "@/components/logo-loader";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return labs.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: labs.find((l) => l.slug === slug)?.title };
}

export default async function LabPage({ params }: Props) {
  const { slug } = await params;
  const lab = getLab(slug);
  if (!lab) notFound();
  // Everything rendered outside <Decision> is prerendered, so it must hold no answers.
  const pub = publicLab(lab.body);
  const style = trackStyle[lab.track];
  const level = getLevel(lab.level);
  const rank = ranks.find((r) => r.level === lab.level)?.name;

  return (
    <article className="mx-auto max-w-3xl space-y-10">
      <Link href="/labs" className="text-sm text-ink-500 hover:text-brand-700">
        ← Scenario Labs
      </Link>
      <header className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${style.header} p-8 text-white sm:p-10`}>
        <p className={`text-xs font-semibold uppercase tracking-[0.2em] ${style.accent}`}>
          {style.label} · Level {level?.number} · {rank}
        </p>
        <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">{lab.title}</h1>
        <p className="mt-3 max-w-2xl text-ink-200">{lab.summary}</p>
        <p className="mt-4 text-xs text-ink-200">About {lab.minutes} minutes</p>
      </header>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink-900">The situation</h2>
        <RichText text={pub.context} className="leading-relaxed text-ink-700" />
      </section>

      {pub.mentalModel?.length ? (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-ink-900">Build the mental model first</h2>
          <ol className="grid gap-3 sm:grid-cols-2">
            {pub.mentalModel.map((step) => (
              <li key={step.title} className="rounded-2xl border border-brand-100 bg-brand-50/50 p-4">
                <p className="font-semibold text-ink-900">{step.title}</p>
                <RichText text={step.body} className="mt-1 text-sm leading-relaxed text-ink-700" />
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section className="space-y-5">
        <h2 className="text-xl font-semibold text-ink-900">Evidence</h2>
        {pub.evidence.map((item, i) => (
          <Evidence key={i} item={item} index={i} />
        ))}
      </section>

      <aside className="rounded-2xl border-l-4 border-emerald-300 bg-emerald-50 p-4 text-emerald-950">
        <p className="text-xs font-semibold uppercase tracking-wide opacity-80">Your task</p>
        <RichText text={pub.task} className="mt-1" />
      </aside>

      <Suspense fallback={<LogoLoader size="section" className="min-h-72" />}>
        <Decision slug={slug} prompt={pub.prompt} options={pub.options} />
      </Suspense>
    </article>
  );
}

/** The member-specific part: the submit form, or the reveal once an attempt is stored. */
async function Decision({ slug, prompt, options }: { slug: string; prompt: string; options: string[] }) {
  await connection();
  if (!isDbConfigured()) return <Notice>Submitting labs needs sign-in, which is switched off in this environment.</Notice>;
  const userId = await currentUserId();
  if (!userId)
    return (
      <Notice>
        <Link href={`/login?next=/labs/${slug}`} className="font-semibold text-brand-700 underline">
          Sign in
        </Link>{" "}
        to submit your diagnosis and see the explanation.
      </Notice>
    );
  const attempt = await getLabAttempt(userId, slug);
  // The panel checks access itself: before submitting it shows only a count and a lock.
  const discussion = <DiscussionPanel discussionRef={`lab:${slug}`} options={options} lockedHint="Submit your diagnosis above to join it." />;
  if (!attempt)
    return (
      <>
        <LabSubmitForm slug={slug} prompt={prompt} options={options} reasoningMax={REASONING_MAX} />
        {discussion}
      </>
    );
  const lab = getLab(slug)!;
  const counts = await labChoiceCounts(slug, lab.body.options.length);
  return (
    <>
      <LabReveal body={lab.body} attempt={attempt} counts={counts} />
      {discussion}
    </>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border border-ink-100 bg-white p-5 text-sm text-ink-700">{children}</p>;
}
