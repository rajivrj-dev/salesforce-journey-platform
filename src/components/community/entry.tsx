"use client";

import { useAppRouter } from "@/lib/use-app-router";
import { Pending, Spinner } from "@/components/spinner";
import { useState } from "react";
import { ago } from "@/lib/community-rules";
import type { AnswerView, PostView } from "@/lib/community-store";
import { call } from "./api";
import { Comments } from "./comments";
import { Editor } from "./editor";
import { ItemMenu } from "./item-menu";
import { Markdown } from "./markdown";
import { Byline } from "./ui";
import { VoteControl } from "./vote-control";

type Viewer = PostView["viewer"];

/** One question, challenge or answer: votes on the left, the text, its byline, actions and comments. */
export function Entry({
  kind,
  item,
  post,
  viewer,
}: {
  kind: "post" | "answer";
  item: PostView | AnswerView;
  post: Pick<PostView, "id" | "kind" | "mine" | "title" | "tags" | "status">;
  viewer: Viewer;
}) {
  const router = useAppRouter();
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(item.body);
  const [saving, setBusy] = useState(false);
  // Stays true until the refreshed page has rendered, not just until the request returns.
  const busy = saving || router.pending;
  const [error, setError] = useState<string | null>(null);
  const signedIn = Boolean(viewer.id);
  const answer = kind === "answer" ? (item as AnswerView) : null;
  const isChallenge = post.kind === "challenge";
  const edited = new Date(item.updatedAt).getTime() - new Date(item.createdAt).getTime() > 60_000;

  async function save() {
    setBusy(true);
    setError(null);
    try {
      if (kind === "post") await call(`/api/community/posts/${item.id}`, "PATCH", { title: post.title, tags: post.tags, body });
      else await call(`/api/community/answers/${item.id}`, "PATCH", { body });
      setEditing(false);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function accept() {
    setBusy(true);
    setError(null);
    try {
      await call(`/api/community/answers/${item.id}/accept`, "POST");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const canAccept = answer && (isChallenge ? viewer.isAdmin : post.mine) && !answer.hidden;
  const marked = answer && (isChallenge ? answer.approved : answer.accepted);

  return (
    <article
      id={kind === "answer" ? `a-${item.id}` : undefined}
      className={`flex gap-4 ${marked ? "rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 sm:p-5" : ""} ${item.hidden ? "opacity-70" : ""}`}
    >
      <div className="flex flex-col items-center gap-3">
        <VoteControl
          targetType={kind}
          targetId={item.id}
          score={item.score}
          myVote={item.myVote}
          canVote={signedIn && !item.mine && !item.hidden}
          viewerPoints={viewer.points}
        />
        {canAccept ? (
          <button
            type="button"
            onClick={accept}
            disabled={busy}
            aria-pressed={Boolean(marked)}
            title={isChallenge ? (marked ? "Remove approval" : "Approve this solution and award the points") : marked ? "Unaccept" : "Accept this answer"}
            className={`grid h-9 w-9 place-items-center rounded-full border-2 transition ${
              marked ? "border-emerald-600 bg-emerald-600 text-white" : "border-ink-200 text-ink-200 hover:border-emerald-600 hover:text-emerald-600"
            }`}
          >
            {busy ? (
              <Spinner className="text-lg" />
            ) : (
              <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
                <path d="M5 10.5l3.2 3L15 6.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </button>
        ) : marked ? (
          <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-600 text-white" title={isChallenge ? "Approved solution" : "Accepted answer"}>
            <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
              <path d="M5 10.5l3.2 3L15 6.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        ) : null}
      </div>

      <div className="min-w-0 flex-1">
        {marked && (
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-700">{isChallenge ? "Approved solution" : "Accepted answer"}</p>
        )}
        {item.hidden && <p className="mb-2 text-xs font-semibold text-amber-700">Hidden while a moderator reviews flags</p>}
        {editing ? (
          <div className="space-y-2">
            <Editor value={body} onChange={setBody} label="Edit" rows={10} />
            <div className="flex gap-2">
              <button type="button" onClick={save} disabled={busy} className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
                <Pending when={busy}>Save</Pending>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setBody(item.body);
                }}
                className="rounded-md px-3 py-2 text-sm text-ink-500 hover:bg-ink-50"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <Markdown>{item.body}</Markdown>
        )}
        {error && (
          <p role="alert" className="mt-2 text-sm text-rose-700">
            {error}
          </p>
        )}
        <div className="mt-4 flex items-center justify-between gap-3">
          <Byline userId={item.author.id} name={item.author.name} points={item.author.points} when={`${kind === "post" ? "asked" : "answered"} ${ago(item.createdAt)}${edited ? " · edited" : ""}`} />
          {signedIn && (
            <ItemMenu
              targetType={kind}
              targetId={item.id}
              canDelete={item.mine || viewer.isAdmin}
              canFlag={!item.mine}
              deleteUrl={kind === "post" ? `/api/community/posts/${item.id}` : `/api/community/answers/${item.id}`}
              onEdit={item.mine || viewer.isAdmin ? () => setEditing(true) : undefined}
              afterDelete={kind === "post" ? `/community${post.kind === "challenge" ? "?tab=challenges" : ""}` : undefined}
            />
          )}
        </div>
        <Comments targetType={kind} targetId={item.id} comments={item.comments} signedIn={signedIn} isAdmin={viewer.isAdmin} />
      </div>
    </article>
  );
}
