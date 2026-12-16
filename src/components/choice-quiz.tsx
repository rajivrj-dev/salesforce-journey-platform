"use client";

import { useState } from "react";
import { useDiscussionUnlock } from "@/components/discussions/unlock-context";

export type Choice = {
  label: string;
  /** "best" = the answer, "possible" = acceptable in some cases, "wrong" = not the answer. */
  verdict: "best" | "possible" | "wrong";
  explanation: string;
};

const verdictStyle = {
  best: "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40",
  possible: "border-amber-500 bg-amber-50 dark:bg-amber-950/40",
  wrong: "border-red-400 bg-red-50 dark:bg-red-950/40",
} as const;

const verdictLabel = { best: "Best answer", possible: "Sometimes right", wrong: "Not the answer" } as const;

/**
 * Pick one option, then see every option's verdict and the reasoning.
 * Used for war room diagnoses and architect decision questions.
 */
export function ChoiceQuiz({ question, choices }: { question: string; choices: Choice[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  // On war room and decision pages, the first pick also opens the discussion.
  const unlock = useDiscussionUnlock();
  const answered = picked !== null;

  return (
    <div className="not-prose my-8 rounded-lg border border-ink-100 p-5 dark:border-zinc-800">
      <p className="mb-4 font-semibold">{question}</p>
      <ul className="space-y-2">
        {choices.map((c, i) => (
          <li key={c.label}>
            <button
              type="button"
              disabled={answered}
              onClick={() => {
                setPicked(i);
                unlock?.(i);
              }}
              className={`w-full rounded-md border-2 p-3 text-left text-sm transition ${
                answered
                  ? verdictStyle[c.verdict]
                  : "border-ink-100 hover:border-brand-500 hover:shadow-md hover:-translate-y-0.5 transition bg-white dark:border-zinc-700"
              } ${answered && picked === i ? "ring-2 ring-brand-600 ring-offset-2 dark:ring-offset-zinc-950" : ""}`}
            >
              <span className="font-medium">{c.label}</span>
              {answered && (
                <span className="mt-2 block">
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    {verdictLabel[c.verdict]}
                    {picked === i ? " (your choice)" : ""}
                  </span>
                  <span className="mt-1 block text-zinc-700 dark:text-zinc-300">{c.explanation}</span>
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {answered && (
        <button type="button" onClick={() => setPicked(null)} className="mt-4 text-sm text-brand-700 hover:underline ">
          Try again
        </button>
      )}
    </div>
  );
}
