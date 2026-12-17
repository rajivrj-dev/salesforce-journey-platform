"use client";

import { useAppRouter } from "@/lib/use-app-router";
import { Pending } from "@/components/spinner";
import { useState } from "react";
import { LIMITS } from "@/lib/community-rules";
import type { CommentView } from "@/lib/community-store";
import { call } from "./api";
import { ItemMenu } from "./item-menu";

/** Short replies under a post or answer: the first 3 show, the rest fold behind "Show more". */
export function Comments({
  targetType,
  targetId,
  comments,
  signedIn,
  isAdmin,
}: {
  targetType: "post" | "answer";
  targetId: string;
  comments: CommentView[];
  signedIn: boolean;
  isAdmin: boolean;
}) {
  const router = useAppRouter();
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const [body, setBody] = useState("");
  const [saving, setBusy] = useState(false);
  // Stays true until the refreshed page has rendered, not just until the request returns.
  const busy = saving || router.pending;
  const [error, setError] = useState<string | null>(null);
  const shown = all ? comments : comments.slice(0, 3);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await call("/api/community/comments", "POST", { targetType, targetId, body });
      setBody("");
      setOpen(false);
      setAll(true);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 border-t border-ink-100 pt-2">
      {shown.length > 0 && (
        <ul className="divide-y divide-ink-50">
          {shown.map((c) => (
            <li key={c.id} className={`group flex items-start gap-2 py-2 text-sm ${c.hidden ? "opacity-60" : ""}`}>
              <p className="min-w-0 flex-1 text-ink-700">
                {c.body} <span className="whitespace-nowrap text-xs text-ink-500">– {c.author.name}</span>
                {c.hidden && <span className="ml-2 text-xs text-amber-700">Hidden for review</span>}
              </p>
              {signedIn && (
                <ItemMenu
                  targetType="comment"
                  targetId={c.id}
                  canDelete={c.mine || isAdmin}
                  canFlag={!c.mine}
                  deleteUrl={`/api/community/comments/${c.id}`}
                  compact
                />
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        {comments.length > 3 && !all && (
          <button type="button" onClick={() => setAll(true)} className="font-medium text-brand-700 hover:underline">
            Show {comments.length - 3} more
          </button>
        )}
        {signedIn && !open && (
          <button type="button" onClick={() => setOpen(true)} className="text-ink-500 hover:text-brand-700">
            Add a comment
          </button>
        )}
      </div>
      {open && (
        <form onSubmit={submit} className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-start">
          <label className="sr-only" htmlFor={`c-${targetId}`}>
            Comment
          </label>
          <textarea
            id={`c-${targetId}`}
            autoFocus
            rows={2}
            maxLength={LIMITS.comment.max}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Ask for detail or suggest an improvement. Answers go below."
            className="min-w-0 flex-1 rounded-md border border-ink-200 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
          <div className="flex gap-2">
            <button disabled={busy || body.trim().length < LIMITS.comment.min} className="rounded-md bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
              <Pending when={busy}>Comment</Pending>
            </button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-md px-3 py-2 text-sm text-ink-500 hover:bg-ink-50">
              Cancel
            </button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-1 text-xs text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}
