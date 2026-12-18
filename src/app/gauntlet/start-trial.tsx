"use client";

import { useState } from "react";
import { useAppRouter } from "@/lib/use-app-router";
import { Pending } from "@/components/spinner";

/** Enter (or resume) a trial. Opening an attempt shows only the rules; nothing is timed until full screen. */
export default function StartTrial({ slug, resumeId, locked, signedOut }: { slug: string; resumeId: string | null; locked: boolean; signedOut: boolean }) {
  const router = useAppRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enter() {
    if (resumeId) return router.push(`/gauntlet/attempt?id=${encodeURIComponent(resumeId)}`);
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/gauntlet/${slug}/start`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (res.ok && body.id) router.push(`/gauntlet/attempt?id=${encodeURIComponent(body.id)}`);
    else {
      setBusy(false);
      setError(body.message ?? "Couldn't open the trial.");
    }
  }

  return (
    <div className="text-right">
      <button
        onClick={enter}
        disabled={locked || busy || router.pending}
        className="rounded-full bg-ink-900 px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-ink-900/20 disabled:opacity-40"
      >
        <Pending when={busy || router.pending}>{signedOut ? "Sign in to enter" : locked ? "Locked" : resumeId ? "Resume trial" : "Enter the trial"}</Pending>
      </button>
      {error && <p className="mt-2 max-w-xs text-xs text-red-600">{error}</p>}
    </div>
  );
}
