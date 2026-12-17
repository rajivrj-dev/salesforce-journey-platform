"use client";

import Link from "next/link";
import { useAppRouter } from "@/lib/use-app-router";
import { Pending } from "@/components/spinner";
import { useState } from "react";
import { call } from "@/components/community/api";
import { ItemMenu } from "@/components/community/item-menu";
import { REVIEW_LIMITS } from "@/lib/collab-rules";
import { ago } from "@/lib/community-rules";
import type { ExplanationView } from "@/lib/discussion-store";

function useAction() {
  const router = useAppRouter();
  const [saving, setBusy] = useState(false);
  // Stays true until the refreshed page has rendered, not just until the request returns.
  const busy = saving || router.pending;
  const [error, setError] = useState<string | null>(null);
  async function run(url: string, body: unknown, after?: () => void) {
    setBusy(true);
    setError(null);
    try {
      await call(url, "POST", body);
      after?.();
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}

/** "Clear for beginners" on foundation-lab explanations: a small, positive signal for teaching well. */
export function BeginnerMark({ e }: { e: ExplanationView }) {
  const { busy, error, run } = useAction();
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={busy || e.mine}
        aria-pressed={e.markedByMe}
        onClick={() => run("/api/discussions/beginner", { answerId: e.id })}
        className={`rounded-full px-3 py-1 text-xs font-semibold transition disabled:cursor-default ${
          e.markedByMe ? "bg-emerald-600 text-white" : "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
        }`}
        title={e.mine ? "Others can mark your explanation" : "This would help a beginner understand"}
      >
        <Pending when={busy}>🌱 Clear for beginners{e.beginnerMarks ? ` · ${e.beginnerMarks}` : ""}</Pending>
      </button>
      {error && <span className="text-xs text-rose-700">{error}</span>}
    </span>
  );
}

/** For the explanation's author: ask one of their cohorts for a peer review. */
export function RequestReview({ e, cohorts }: { e: ExplanationView; cohorts: { slug: string; name: string }[] }) {
  const { busy, error, run } = useAction();
  if (e.reviewCohort) {
    const name = cohorts.find((c) => c.slug === e.reviewCohort)?.name ?? "your cohort";
    return <p className="text-xs text-ink-500">Peer review requested from {name}.</p>;
  }
  if (!cohorts.length)
    return (
      <p className="text-xs text-ink-500">
        Want feedback?{" "}
        <Link href="/community/cohorts" className="font-medium text-brand-700 hover:underline">
          Join a cohort
        </Link>{" "}
        and ask it to review your explanation.
      </p>
    );
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="text-ink-500">Ask for a peer review:</span>
      {cohorts.map((c) => (
        <button
          key={c.slug}
          type="button"
          disabled={busy}
          onClick={() => run("/api/discussions/review-request", { answerId: e.id, cohort: c.slug })}
          className="rounded-full bg-white px-3 py-1 font-semibold text-ink-700 ring-1 ring-ink-100 hover:ring-brand-500"
        >
          {c.name}
        </button>
      ))}
      {error && <span className="text-rose-700">{error}</span>}
    </div>
  );
}

/** Peer reviews under an explanation, the author's "helpful" toggle, and the form for others. */
export function PeerReviews({ e, isAdmin }: { e: ExplanationView; isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ strengths: "", risk: "", suggestion: "" });
  const { busy, error, run } = useAction();
  const reviewed = e.reviews.some((r) => r.mine);
  const field = "w-full rounded-lg border border-ink-100 p-2 text-sm focus:border-brand-500 focus:outline-none";

  return (
    <div className="space-y-2">
      {e.reviews.length > 0 && (
        <ul className="space-y-2">
          {e.reviews.map((r) => (
            <li key={r.id} className={`rounded-xl border p-3 text-sm ${r.helpful ? "border-emerald-300 bg-emerald-50/60" : "border-ink-100 bg-ink-50/40"} ${r.hidden ? "opacity-60" : ""}`}>
              <div className="flex items-center gap-2 text-xs text-ink-500">
                <span className="font-semibold text-ink-700">Peer review by {r.author.name}</span>
                <span>· {ago(r.createdAt)}</span>
                {r.helpful && <span className="rounded-full bg-emerald-600 px-2 py-0.5 font-semibold text-white">Helpful</span>}
                <span className="ml-auto">
                  <ItemMenu targetType="comment" targetId={r.id} canDelete={r.mine || isAdmin} canFlag={!r.mine} deleteUrl={`/api/community/comments/${r.id}`} compact />
                </span>
              </div>
              <dl className="mt-2 space-y-1.5">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">What&apos;s strong</dt>
                  <dd className="text-ink-700">{r.fields.strengths}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-rose-700">Risk missed</dt>
                  <dd className="text-ink-700">{r.fields.risk}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-brand-700">Suggestion</dt>
                  <dd className="text-ink-700">{r.fields.suggestion}</dd>
                </div>
              </dl>
              {e.mine && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run("/api/discussions/review/helpful", { reviewId: r.id })}
                  className="mt-2 text-xs font-semibold text-emerald-700 hover:underline"
                >
                  {r.helpful ? "Undo helpful" : "Mark helpful"}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!e.mine && !reviewed && !open && (
        <button type="button" onClick={() => setOpen(true)} className="text-xs font-medium text-brand-700 hover:underline">
          Write a peer review
        </button>
      )}
      {open && (
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            run("/api/discussions/review", { answerId: e.id, ...f }, () => setOpen(false));
          }}
          className="space-y-2 rounded-xl border border-ink-100 bg-white p-3"
        >
          <p className="text-xs text-ink-500">Constructive design feedback. Be specific and kind.</p>
          <textarea required rows={2} maxLength={REVIEW_LIMITS.strengths.max} value={f.strengths} onChange={(ev) => setF({ ...f, strengths: ev.target.value })} placeholder="What's strong in this reasoning" className={field} />
          <textarea required rows={2} maxLength={REVIEW_LIMITS.risk.max} value={f.risk} onChange={(ev) => setF({ ...f, risk: ev.target.value })} placeholder="A risk or edge case it misses" className={field} />
          <textarea required rows={2} maxLength={REVIEW_LIMITS.suggestion.max} value={f.suggestion} onChange={(ev) => setF({ ...f, suggestion: ev.target.value })} placeholder="One concrete suggestion" className={field} />
          {error && <p className="text-xs text-rose-700">{error}</p>}
          <div className="flex gap-2">
            <button disabled={busy} className="rounded-full bg-brand-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
              <Pending when={busy}>Post review</Pending>
            </button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-full px-3 py-1.5 text-xs text-ink-700 hover:bg-ink-50">
              Cancel
            </button>
          </div>
        </form>
      )}
      {!open && error && <p className="text-xs text-rose-700">{error}</p>}
    </div>
  );
}
