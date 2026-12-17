"use client";

import { useAppRouter } from "@/lib/use-app-router";
import { useState } from "react";
import { useProgress } from "@/lib/progress";
import { Pending } from "@/components/spinner";

/** Pick one option, optionally explain why, submit. The page re-renders with the reveal once stored. */
export function LabSubmitForm({ slug, prompt, options, reasoningMax }: { slug: string; prompt: string; options: string[]; reasoningMax: number }) {
  const router = useAppRouter();
  const { refresh } = useProgress();
  const [picked, setPicked] = useState<number | null>(null);
  const [reasoning, setReasoning] = useState("");
  const [saving, setBusy] = useState(false);
  // Stays true until the refreshed page has rendered, not just until the request returns.
  const busy = saving || router.pending;
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (picked === null || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/labs/${slug}/submit`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ choice: picked, reasoning }),
      });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { message?: string }).message ?? "Something went wrong. Try again.");
      router.refresh();
      void refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="lab-prompt">
      <h2 id="lab-prompt" className="text-lg font-semibold text-ink-900">
        {prompt}
      </h2>
      <div role="radiogroup" aria-labelledby="lab-prompt" className="space-y-2">
        {options.map((label, i) => {
          const on = picked === i;
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={busy}
              onClick={() => setPicked(i)}
              className={`flex w-full items-start gap-3 rounded-xl border-2 p-3 text-left text-sm transition ${
                on ? "border-brand-600 bg-brand-50" : "border-ink-100 bg-white hover:border-brand-500"
              }`}
            >
              <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${on ? "bg-brand-600 text-white" : "bg-ink-50 text-ink-700"}`}>
                {String.fromCharCode(65 + i)}
              </span>
              <span className="text-ink-900">{label}</span>
            </button>
          );
        })}
      </div>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium text-ink-900">Why? (optional)</span>
        <textarea
          value={reasoning}
          onChange={(e) => setReasoning(e.target.value.slice(0, reasoningMax))}
          rows={3}
          disabled={busy}
          placeholder="What breaks, and why you ruled out the closest other option. Only you see this."
          className="w-full rounded-xl border border-ink-100 p-3 text-sm focus:border-brand-500 focus:outline-none"
        />
        <span className="block text-right text-xs text-ink-500">
          {reasoning.length} / {reasoningMax}
        </span>
      </label>
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-900">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={submit}
          disabled={picked === null || busy}
          className="rounded-full bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/20 transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Pending when={busy}>{busy ? "Submitting…" : "Submit my diagnosis"}</Pending>
        </button>
        <p className="text-xs text-ink-500">Your first answer is final. The explanation and discussion open after you submit.</p>
      </div>
    </section>
  );
}
