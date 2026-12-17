"use client";

import { useAppRouter } from "@/lib/use-app-router";
import { Pending } from "@/components/spinner";
import { useState } from "react";
import { call } from "@/components/community/api";

export default function ModerateButtons({ targetType, targetId }: { targetType: string; targetId: string }) {
  const router = useAppRouter();
  const [saving, setBusy] = useState(false);
  // Stays true until the refreshed page has rendered, not just until the request returns.
  const busy = saving || router.pending;
  const [error, setError] = useState<string | null>(null);
  async function act(action: "keep" | "remove") {
    setBusy(true);
    setError(null);
    try {
      await call("/api/community/moderation", "POST", { targetType, targetId, action });
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div className="mt-3 flex items-center gap-2">
      <button type="button" disabled={busy} onClick={() => act("keep")} className="rounded-md border border-ink-200 px-3 py-1.5 text-xs font-medium hover:bg-ink-50 disabled:opacity-50">
        <Pending when={busy}>Keep it</Pending>
      </button>
      <button type="button" disabled={busy} onClick={() => act("remove")} className="rounded-md bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50">
        <Pending when={busy}>Remove and take back points</Pending>
      </button>
      {error && <span className="text-xs text-rose-700">{error}</span>}
    </div>
  );
}
