"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LIMITS } from "@/lib/community-rules";
import { call } from "./api";
import { Editor } from "./editor";

/** "Your answer" / "Your solution" box at the foot of a question or challenge. */
export function AnswerForm({ postId, challenge, points }: { postId: string; challenge: boolean; points?: number | null }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { id } = await call<{ id: string }>(`/api/community/posts/${postId}/answers`, "POST", { body });
      setBody("");
      router.refresh();
      setTimeout(() => document.getElementById(`a-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 400);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <h2 className="text-xl font-semibold">{challenge ? "Your solution" : "Your answer"}</h2>
      <p className="text-sm text-ink-500">
        {challenge
          ? `Explain your approach and include the code. Only you and the reviewers see it until the challenge closes. An approved solution earns ${points ?? 0} points.`
          : "Explain the why, not just the fix. Each upvote earns you 10 points, and an accepted answer 15."}
      </p>
      <Editor value={body} onChange={setBody} label={challenge ? "Your solution" : "Your answer"} rows={10} />
      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}
      <button disabled={busy || body.trim().length < LIMITS.body.min} className="rounded-md bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50">
        {busy ? "Posting…" : challenge ? "Submit solution" : "Post your answer"}
      </button>
    </form>
  );
}
