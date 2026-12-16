import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { CompleteButton } from "@/components/complete-button";
import { DiscussionPanel } from "@/components/discussions/discussion-panel";
import { DiscussionUnlockProvider } from "@/components/discussions/unlock-context";
import type { ActivityKind } from "@/lib/progress";

const theme: Record<string, { label: string; accent: string; bg: string }> = {
  "war-room": { label: "War room", accent: "text-red-300", bg: "from-ink-900 via-ink-900 to-red-950" },
  decision: { label: "Architect decision", accent: "text-gold-400", bg: "from-ink-900 via-ink-900 to-ink-700" },
  scenario: { label: "Scenario set", accent: "text-brand-200", bg: "from-ink-900 via-ink-700 to-brand-700" },
};

/** Per-request part: the discussion depends on who is viewing. */
async function Discussion({ discussionRef }: { discussionRef: string }) {
  await connection();
  return <DiscussionPanel discussionRef={discussionRef} lockedHint="Pick your answer above to join it." />;
}

/**
 * Shared page frame for war rooms, decisions and scenario sets: branded header, body, XP claim.
 * War rooms and decisions also get a discussion that opens once the learner picks an answer.
 */
export function DetailShell({
  kind,
  id,
  back,
  eyebrow,
  title,
  summary,
  children,
}: {
  kind: Extract<ActivityKind, "war-room" | "decision" | "scenario">;
  id: string;
  back: { href: string; label: string };
  eyebrow?: string;
  title: string;
  summary: string;
  children: ReactNode;
}) {
  const t = theme[kind];
  const discussionRef = kind === "scenario" ? null : id;
  return (
    <article className="focus-article space-y-8">
      <Link href={back.href} className="text-sm text-ink-500 hover:text-brand-700">
        ← {back.label}
      </Link>
      <header className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${t.bg} p-8 text-white sm:p-10`}>
        <svg aria-hidden viewBox="0 0 200 200" className="absolute -right-8 -top-8 h-52 w-52 opacity-25">
          <circle cx="100" cy="100" r="70" fill="none" stroke="currentColor" strokeWidth="2" />
          <circle cx="100" cy="100" r="95" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="3 7" />
        </svg>
        <p className={`relative text-xs font-semibold uppercase tracking-[0.2em] ${t.accent}`}>{eyebrow ?? t.label}</p>
        <h1 className="relative mt-2 text-3xl font-semibold sm:text-4xl">{title}</h1>
        <p className="relative mt-3 max-w-2xl text-ink-200">{summary}</p>
      </header>
      {discussionRef ? (
        <DiscussionUnlockProvider discussionRef={discussionRef}>
          <div className="prose prose-slate max-w-none prose-headings:text-ink-900 prose-a:text-brand-700">{children}</div>
        </DiscussionUnlockProvider>
      ) : (
        <div className="prose prose-slate max-w-none prose-headings:text-ink-900 prose-a:text-brand-700">{children}</div>
      )}
      <CompleteButton id={id} kind={kind} label={kind === "war-room" ? "Incident resolved" : "Mark as complete"} />
      {discussionRef && (
        <Suspense fallback={null}>
          <Discussion discussionRef={discussionRef} />
        </Suspense>
      )}
    </article>
  );
}
