"use client";

import { useState } from "react";
import { useAppRouter } from "@/lib/use-app-router";
import { Pending } from "@/components/spinner";

type Decision = "cleared" | "voided" | "excused";

/** Clear, void or excuse a proctored attempt. */
export default function ReviewActions({
  id,
  status,
  passed,
  review,
}: {
  id: string;
  status: string;
  passed: boolean;
  review: Decision | null;
}) {
  const router = useAppRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<Decision | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<Decision | null>(null);
  if (status === "active") return <p className="text-sm text-ink-500">This attempt is still in progress.</p>;
  if (review === "voided") return <p className="text-sm text-ink-500">The result was voided. That decision is final.</p>;

  async function decide(decision: Decision) {
    setBusy(decision);
    setError(null);
    const res = await fetch(`/api/admin/proctoring/${encodeURIComponent(id)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ decision, note }),
    });
    if (!res.ok) {
      setError(((await res.json().catch(() => ({}))) as { message?: string }).message ?? "Couldn't save the decision.");
      setBusy(null);
      return;
    }
    // The button keeps spinning until the refreshed page has rendered.
    router.refresh();
    setBusy(null);
    setLast(decision);
  }

  const options: { d: Decision; label: string; help: string; show: boolean; style: string }[] = [
    { d: "cleared", label: "Clear", help: "Looks fine: the result stands.", show: true, style: "border border-ink-200 text-ink-900" },
    {
      d: "voided",
      label: "Void pass",
      help: "Withdraws the pass, its XP and badge credit.",
      show: passed,
      style: "bg-red-600 text-white",
    },
    {
      d: "excused",
      label: "Excuse",
      help: "Genuine accident: skip the 24-hour wait so they can retry now.",
      show: status === "terminated",
      style: "bg-brand-600 text-white",
    },
  ];

  return (
    <section className="space-y-3 rounded-2xl border border-ink-100 bg-white p-6">
      <h2 className="text-lg font-semibold text-ink-900">Decision{review && <span className="ml-2 text-sm font-normal text-ink-500">(currently {review})</span>}</h2>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={500}
        rows={2}
        placeholder="Optional note for the record"
        className="w-full rounded-lg border border-ink-200 px-3 py-2 text-sm"
      />
      <div className="flex flex-wrap gap-3">
        {options
          .filter((o) => o.show)
          .map((o) => (
            <div key={o.d} className="space-y-1">
              <button onClick={() => decide(o.d)} disabled={busy !== null || router.pending} className={`rounded-full px-4 py-1.5 text-sm font-semibold disabled:opacity-50 ${o.style}`}>
                <Pending when={busy === o.d || (router.pending && last === o.d)}>{o.label}</Pending>
              </button>
              <p className="max-w-[14rem] text-xs text-ink-500">{o.help}</p>
            </div>
          ))}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  );
}
