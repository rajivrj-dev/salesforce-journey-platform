"use client";

import { useAppRouter } from "@/lib/use-app-router";
import { useState } from "react";
import { call } from "@/components/community/api";
import type { ExplanationFields } from "@/db/schema";
import { EXPLANATION_LIMITS as L, trapTags, type TrapTag } from "@/lib/discussion-rules";
import { Pending } from "@/components/spinner";

/** The three structured fields that keep explanations focused. One explanation per member; editing replaces it. */
export function ExplanationForm({
  discussionRef,
  options,
  initial,
  onDone,
}: {
  discussionRef: string;
  /** Lab option labels to pick the ruled-out option from; free text when absent. */
  options?: string[];
  initial?: ExplanationFields;
  onDone?: () => void;
}) {
  const router = useAppRouter();
  const [rootCause, setRootCause] = useState(initial?.rootCause ?? "");
  const [option, setOption] = useState(initial?.ruledOut.option ?? "");
  const [why, setWhy] = useState(initial?.ruledOut.why ?? "");
  const [trap, setTrap] = useState<TrapTag>(initial?.trap ?? "bulk-scale");
  const [trapNote, setTrapNote] = useState(initial?.trapNote ?? "");
  const [saving, setBusy] = useState(false);
  // Stays true until the refreshed page has rendered, not just until the request returns.
  const busy = saving || router.pending;
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await call("/api/discussions/explanation", "POST", { ref: discussionRef, rootCause, ruledOut: { option, why }, trap, trapNote });
      onDone?.();
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const field = "w-full rounded-xl border border-ink-100 bg-white p-3 text-sm focus:border-brand-500 focus:outline-none";
  const count = (n: number, max: number) => (
    <span className={`text-xs tabular-nums ${n > max ? "text-red-700" : "text-ink-500"}`}>
      {n} / {max}
    </span>
  );

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-ink-100 bg-ink-50/50 p-5">
      <label className="block space-y-1.5">
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-semibold text-ink-900">Root cause: what breaks</span>
          {count(rootCause.length, L.rootCause.max)}
        </span>
        <textarea
          required
          rows={3}
          value={rootCause}
          onChange={(e) => setRootCause(e.target.value)}
          placeholder="What fails, under which conditions, and why. Be specific: volumes, users, timings."
          className={field}
        />
      </label>

      <fieldset className="space-y-1.5">
        <legend className="text-sm font-semibold text-ink-900">Why I ruled out the closest option</legend>
        {options ? (
          <select value={option} onChange={(e) => setOption(e.target.value)} className={field} aria-label="Option you ruled out">
            <option value="">Choose the option you ruled out</option>
            {options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        ) : (
          <input value={option} onChange={(e) => setOption(e.target.value)} maxLength={L.option} placeholder="The option you ruled out (short)" className={field} />
        )}
        <textarea required rows={2} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="What makes it tempting, and what it misses." className={field} />
        <span className="block text-right">{count(why.length, L.why.max)}</span>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-ink-900">AI trap or org caveat</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup">
          {trapTags.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={trap === t.id}
              onClick={() => setTrap(t.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${trap === t.id ? "bg-ink-900 text-white" : "bg-white text-ink-700 ring-1 ring-ink-100 hover:ring-brand-500"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <input value={trapNote} onChange={(e) => setTrapNote(e.target.value)} maxLength={L.trapNote} placeholder="Optional: the caveat in one line" className={field} />
      </fieldset>

      <p className="text-xs text-ink-500">
        Explain the reasoning, not just the letter. No exam questions or answers, customer data or secrets: see the community rules.
      </p>
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-900">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
          <Pending when={busy}>{busy ? "Saving…" : initial ? "Save changes" : "Post my explanation"}</Pending>
        </button>
        {onDone && (
          <button type="button" onClick={onDone} className="rounded-full px-4 py-2 text-sm text-ink-700 hover:bg-ink-50">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
