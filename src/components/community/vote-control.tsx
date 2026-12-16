"use client";

import { useState } from "react";
import { DOWNVOTE_MIN_POINTS } from "@/lib/community-rules";
import { call } from "./api";

type Props = {
  targetType: "post" | "answer";
  targetId: string;
  score: number;
  myVote: number;
  /** False for your own posts and when signed out. */
  canVote: boolean;
  viewerPoints: number;
};

/** Up/down arrows with the score between them. Updates at once and rolls back if the server refuses. */
export function VoteControl({ targetType, targetId, score: initialScore, myVote: initialVote, canVote, viewerPoints }: Props) {
  const [score, setScore] = useState(initialScore);
  const [mine, setMine] = useState(initialVote);
  const [error, setError] = useState<string | null>(null);
  const [bump, setBump] = useState(0);

  async function vote(dir: 1 | -1) {
    if (!canVote) return;
    const next = mine === dir ? 0 : dir;
    const before = { score, mine };
    setScore(score + next - mine);
    setMine(next);
    setBump((b) => b + 1);
    setError(null);
    try {
      const r = await call<{ value: number; score: number }>("/api/community/vote", "POST", { targetType, targetId, value: next });
      setScore(r.score);
      setMine(r.value);
    } catch (e) {
      setScore(before.score);
      setMine(before.mine);
      setError((e as Error).message);
    }
  }

  const downLocked = viewerPoints < DOWNVOTE_MIN_POINTS && mine !== -1;
  const btn = (on: boolean) =>
    `grid h-8 w-8 place-items-center rounded-full transition ${
      on ? "bg-brand-600 text-white shadow-sm" : "text-ink-500 hover:bg-brand-50 hover:text-brand-700"
    } disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent`;

  return (
    <div className="relative flex flex-col items-center gap-0.5">
      <button type="button" aria-label="Upvote: this is useful" aria-pressed={mine === 1} disabled={!canVote} onClick={() => vote(1)} className={btn(mine === 1)}>
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden>
          <path d="M10 4l6 8H4z" />
        </svg>
      </button>
      <span key={bump} className={`font-mono text-sm font-semibold ${bump ? "animate-pop" : ""} ${score > 0 ? "text-ink-900" : "text-ink-500"}`} aria-label={`Score ${score}`}>
        {score}
      </span>
      <button
        type="button"
        aria-label={downLocked ? `Downvote (unlocks at ${DOWNVOTE_MIN_POINTS} points)` : "Downvote: this is not useful"}
        title={downLocked ? `Downvoting unlocks at ${DOWNVOTE_MIN_POINTS} community points` : undefined}
        aria-pressed={mine === -1}
        disabled={!canVote || downLocked}
        onClick={() => vote(-1)}
        className={btn(mine === -1)}
      >
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden>
          <path d="M10 16l6-8H4z" />
        </svg>
      </button>
      {error && (
        <p role="alert" className="absolute left-10 top-0 z-10 w-56 rounded-md bg-ink-900 px-3 py-2 text-xs text-white shadow-lg">
          {error}
          <button type="button" className="ml-2 underline" onClick={() => setError(null)}>
            OK
          </button>
        </p>
      )}
    </div>
  );
}
