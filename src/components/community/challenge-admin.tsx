"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "./api";

/** Admins close a challenge to reveal every solution, or reopen it. */
export function ChallengeStatusButton({ postId, status }: { postId: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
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
      {closed ? "Reopen challenge" : "Close and reveal solutions"}
    </button>
  );
}
