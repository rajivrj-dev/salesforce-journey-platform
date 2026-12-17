"use client";

import { useAppRouter } from "@/lib/use-app-router";
import { Pending } from "@/components/spinner";
import { useState } from "react";
import { call } from "./api";

/** Admins close a challenge to reveal every solution, or reopen it. */
export function ChallengeStatusButton({ postId, status }: { postId: string; status: string }) {
  const router = useAppRouter();
  const [saving, setBusy] = useState(false);
  // Stays true until the refreshed page has rendered, not just until the request returns.
  const busy = saving || router.pending;
  const closed = status === "closed";
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await call(`/api/community/posts/${postId}`, "PATCH", { status: closed ? "open" : "closed" });
          router.refresh();
        } finally {
          setBusy(false);
        }
      }}
      className="rounded-md border border-ink-200 px-3 py-1.5 text-xs font-medium text-ink-700 hover:bg-ink-50 disabled:opacity-50"
    >
      <Pending when={busy}>{closed ? "Reopen challenge" : "Close and reveal solutions"}</Pending>
    </button>
  );
}
