"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAppRouter } from "@/lib/use-app-router";
import { useEffect, useState } from "react";
import { call } from "@/components/community/api";
import { Editor } from "@/components/community/editor";
import { cleanTags, difficulties, findSecret, LIMITS, suggestedTags, type Difficulty } from "@/lib/community-rules";
import { Pending } from "@/components/spinner";

type Similar = { id: string; title: string; answerCount: number; solved: boolean };

const questionTemplate = `**What I'm trying to do**


**What happens instead** (exact error message, if any)


**What I've tried**

\`\`\`apex
// the smallest code that shows the problem
\`\`\`
`;

/** One calm form: title, details, tags. Admins can switch it to "Challenge" and pick a difficulty. */
export default function AskForm() {
  const router = useAppRouter();
  const params = useSearchParams();
  const [isAdmin, setIsAdmin] = useState(false);
  const [kind, setKind] = useState<"question" | "challenge">(params.get("kind") === "challenge" ? "challenge" : "question");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState(questionTemplate);
  const [tagInput, setTagInput] = useState("");
  // A cohort page links here with ?tag=cohort-... so the question shows on that cohort's board.
  const [tags, setTags] = useState<string[]>(() => cleanTags([params.get("tag") ?? ""]));
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [similar, setSimilar] = useState<Similar[]>([]);
  const [saving, setBusy] = useState(false);
  // Stays true until the refreshed page has rendered, not just until the request returns.
  const busy = saving || router.pending;
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    call<{ isAdmin: boolean }>("/api/community/me", "GET")
      .then((m) => setIsAdmin(m.isAdmin))
      .catch(() => setIsAdmin(false));
  }, []);

  // Similar questions while typing the title, so people find an existing answer first.
  useEffect(() => {
    if (kind !== "question" || title.trim().length < 12) return;
    const t = setTimeout(() => {
      call<{ items: Similar[] }>(`/api/community/posts?q=${encodeURIComponent(title.trim())}`, "GET")
        .then((r) => setSimilar(r.items))
        .catch(() => setSimilar([]));
    }, 400);
    return () => clearTimeout(t);
  }, [title, kind]);

  const challenge = kind === "challenge" && isAdmin;
  const shownSimilar = kind === "question" && title.trim().length >= 12 ? similar : [];
  const secret = findSecret(body);

  function addTag(raw: string) {
    setTags((t) => cleanTags([...t, raw]));
    setTagInput("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { id } = await call<{ id: string }>("/api/community/posts", "POST", {
        kind: challenge ? "challenge" : "question",
        title,
        body: body === questionTemplate ? "" : body,
        tags: cleanTags([...tags, tagInput]),
        difficulty,
      });
      router.push(`/community/p/${id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-8">
      <header>
        <Link href={challenge ? "/community?tab=challenges" : "/community"} className="text-sm text-brand-700 hover:underline">
          ← Community
        </Link>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">{challenge ? "Set a challenge" : "Ask the community"}</h1>
        <p className="mt-1 text-ink-500">
          {challenge
            ? "Describe a realistic task with clear acceptance criteria. Members submit private solutions; you approve the correct ones."
            : "Good questions get answered fast: one problem, the exact error, and what you already tried."}
        </p>
        {isAdmin && (
          <div className="mt-4 inline-flex rounded-full bg-ink-50 p-0.5 text-sm font-medium">
            {(["question", "challenge"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`rounded-full px-4 py-1 ${kind === k ? "bg-white text-ink-900 shadow-sm" : "text-ink-500"}`}
              >
                {k === "question" ? "Question" : "Challenge"}
              </button>
            ))}
          </div>
        )}
      </header>

      <div className="space-y-2">
        <label htmlFor="title" className="block font-semibold">
          Title
        </label>
        <input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={LIMITS.title.max}
          placeholder={challenge ? "e.g. Make this order sync idempotent under retries" : "e.g. Why does my trigger throw MIXED_DML_OPERATION when creating a user?"}
          className="w-full rounded-lg border border-ink-200 bg-white px-4 py-2.5 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        />
        {shownSimilar.length > 0 && (
          <div className="rounded-lg border border-brand-100 bg-brand-50/50 p-3 text-sm">
            <p className="font-medium text-ink-700">These might already answer it:</p>
            <ul className="mt-1 space-y-1">
              {shownSimilar.map((s) => (
                <li key={s.id}>
                  <Link href={`/community/p/${s.id}`} target="_blank" className="text-brand-700 hover:underline">
                    {s.solved && "✓ "}
                    {s.title}
                  </Link>
                  <span className="ml-2 text-xs text-ink-500">{s.answerCount} answers</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {challenge && (
        <fieldset className="space-y-2">
          <legend className="font-semibold">Difficulty</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {difficulties.map((d) => (
              <label
                key={d.id}
                className={`cursor-pointer rounded-lg border px-3 py-2 text-center text-sm ${difficulty === d.id ? "border-gold-500 bg-gold-100 font-semibold" : "border-ink-200 hover:border-ink-500"}`}
              >
                <input type="radio" name="difficulty" value={d.id} checked={difficulty === d.id} onChange={() => setDifficulty(d.id)} className="sr-only" />
                {d.label}
                <span className="block font-mono text-xs text-ink-500">{d.points} pts</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="space-y-2">
        <p className="font-semibold">{challenge ? "The task" : "Details"}</p>
        <Editor value={body} onChange={setBody} label="Details" rows={14} />
        {secret ? (
          <p role="alert" className="text-sm text-rose-700">
            This looks like it contains {secret}. Remove it: everyone can read posts.
          </p>
        ) : (
          <p className="text-xs text-ink-500">Never paste passwords, tokens, org IDs or customer data. Use GlobalMart-style made-up names.</p>
        )}
      </div>

      <div className="space-y-2">
        <label htmlFor="tags" className="block font-semibold">
          Tags <span className="font-normal text-ink-500">(up to {LIMITS.tags})</span>
        </label>
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-ink-200 bg-white px-3 py-2 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
          {tags.map((t) => (
            <span key={t} className="inline-flex items-center gap-1 rounded-md bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
              {t}
              <button type="button" aria-label={`Remove ${t}`} onClick={() => setTags(tags.filter((x) => x !== t))} className="text-brand-700/60 hover:text-brand-700">
                ×
              </button>
            </span>
          ))}
          {tags.length < LIMITS.tags && (
            <input
              id="tags"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === "," || e.key === " ") && tagInput.trim()) {
                  e.preventDefault();
                  addTag(tagInput);
                } else if (e.key === "Backspace" && !tagInput && tags.length) setTags(tags.slice(0, -1));
              }}
              placeholder={tags.length ? "" : "apex, flow, integration…"}
              className="min-w-32 flex-1 py-0.5 text-sm outline-none"
            />
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {suggestedTags
            .filter((t) => !tags.includes(t))
            .slice(0, 12)
            .map((t) => (
              <button key={t} type="button" disabled={tags.length >= LIMITS.tags} onClick={() => addTag(t)} className="rounded-md bg-ink-50 px-2 py-0.5 text-xs text-ink-500 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-40">
                + {t}
              </button>
            ))}
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      )}
      <div className="flex items-center gap-4">
        <button
          disabled={busy || title.trim().length < LIMITS.title.min || Boolean(secret)}
          className={`rounded-full px-6 py-2.5 text-sm font-semibold text-white shadow-sm disabled:opacity-50 ${challenge ? "bg-gold-500 hover:bg-gold-600" : "bg-brand-600 hover:bg-brand-700"}`}
        >
          <Pending when={busy}>{busy ? "Posting…" : challenge ? "Publish challenge" : "Post your question"}</Pending>
        </button>
        <Link href="/community" className="text-sm text-ink-500 hover:underline">
          Cancel
        </Link>
      </div>
    </form>
  );
}
