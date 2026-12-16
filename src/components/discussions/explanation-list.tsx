"use client";

import { useState } from "react";
import { Comments } from "@/components/community/comments";
import { ItemMenu } from "@/components/community/item-menu";
import { Byline } from "@/components/community/ui";
import { VoteControl } from "@/components/community/vote-control";
import { ago } from "@/lib/community-rules";
import { trapLabel, trapTags, type TrapTag } from "@/lib/discussion-rules";
import type { ExplanationView } from "@/lib/discussion-store";
import { ExplanationForm } from "./explanation-form";
import { BeginnerMark, PeerReviews, RequestReview } from "./peer-review";

type Viewer = { id: string; isAdmin: boolean; points: number; cohorts: { slug: string; name: string }[] };

/** Explanations sorted by votes, top ones labelled, filterable by trap tag. */
export function ExplanationList({
  discussionRef,
  explanations,
  viewer,
  options,
  beginnerMarks,
}: {
  discussionRef: string;
  explanations: ExplanationView[];
  viewer: Viewer;
  options?: string[];
  beginnerMarks: boolean;
}) {
  const [filter, setFilter] = useState<TrapTag | null>(null);
  const [editing, setEditing] = useState(false);
  const used = trapTags.filter((t) => explanations.some((e) => e.fields.trap === t.id));
  const shown = filter ? explanations.filter((e) => e.fields.trap === filter) : explanations;

  if (!explanations.length) return <p className="text-sm text-ink-500">No explanations yet. Yours can be the first.</p>;

  return (
    <div className="space-y-4">
      {used.length > 1 && (
        <div className="flex flex-wrap gap-2 text-xs" aria-label="Filter by trap">
          <button type="button" onClick={() => setFilter(null)} className={`rounded-full px-3 py-1 font-semibold ${filter ? "bg-ink-50 text-ink-700" : "bg-ink-900 text-white"}`}>
            All {explanations.length}
          </button>
          {used.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`rounded-full px-3 py-1 font-semibold ${filter === t.id ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-700"}`}
            >
              {t.label} {explanations.filter((e) => e.fields.trap === t.id).length}
            </button>
          ))}
        </div>
      )}
      <ul className="space-y-4">
        {shown.map((e) =>
          e.mine && editing ? (
            <li key={e.id}>
              <ExplanationForm discussionRef={discussionRef} options={options} initial={e.fields} onDone={() => setEditing(false)} />
            </li>
          ) : (
            <li key={e.id} className={`flex gap-4 rounded-2xl border bg-white p-5 ${e.top ? "border-gold-400 shadow-sm" : "border-ink-100"} ${e.hidden ? "opacity-60" : ""}`}>
              <VoteControl targetType="answer" targetId={e.id} score={e.score} myVote={e.myVote} canVote={!e.mine} viewerPoints={viewer.points} />
              <div className="min-w-0 flex-1 space-y-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  {e.top && <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-semibold text-gold-600">Top explanation</span>}
                  <span className="rounded-full bg-ink-50 px-2.5 py-0.5 text-xs font-semibold text-ink-700">{trapLabel(e.fields.trap)}</span>
                  {e.hidden && <span className="text-xs text-amber-700">Hidden for review</span>}
                  <span className="ml-auto">
                    <ItemMenu
                      targetType="answer"
                      targetId={e.id}
                      canDelete={e.mine || viewer.isAdmin}
                      canFlag={!e.mine}
                      deleteUrl={`/api/community/answers/${e.id}`}
                      onEdit={e.mine ? () => setEditing(true) : undefined}
                    />
                  </span>
                </div>
                <section>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-500">Root cause</h4>
                  <p className="mt-1 whitespace-pre-line text-ink-900">{e.fields.rootCause}</p>
                </section>
                <section>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-500">Ruled out the closest option</h4>
                  {e.fields.ruledOut.option && <p className="mt-1 border-l-2 border-ink-100 pl-2 text-xs italic text-ink-500">{e.fields.ruledOut.option}</p>}
                  <p className="mt-1 whitespace-pre-line text-ink-700">{e.fields.ruledOut.why}</p>
                </section>
                {e.fields.trapNote && (
                  <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-950">
                    <span className="font-semibold">Caveat: </span>
                    {e.fields.trapNote}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  <Byline name={e.author.name} points={e.author.points} when={ago(e.createdAt)} />
                  {beginnerMarks && <BeginnerMark e={e} />}
                </div>
                {e.mine && <RequestReview e={e} cohorts={viewer.cohorts} />}
                <PeerReviews e={e} isAdmin={viewer.isAdmin} />
                <Comments targetType="answer" targetId={e.id} comments={e.comments} signedIn isAdmin={viewer.isAdmin} />
              </div>
            </li>
          ),
        )}
      </ul>
    </div>
  );
}
