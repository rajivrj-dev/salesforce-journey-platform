"use client";

import Link from "next/link";
import { useAppRouter } from "@/lib/use-app-router";
import { useState } from "react";
import { call } from "@/components/community/api";
import { Editor } from "@/components/community/editor";
import { ago } from "@/lib/community-rules";
import { GIG_LIMITS, ownerMoves, proposalStatusLabel, type ProposalStatus } from "@/lib/gig-rules";
import type { MessageView } from "@/lib/gig-store";
import { Pending } from "@/components/spinner";

function useAction() {
  const router = useAppRouter();
  const [saving, setBusy] = useState(false);
  // Stays true until the refreshed page has rendered, not just until the request returns.
  const busy = saving || router.pending;
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>, after?: () => void) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      after?.();
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run, router };
}

/** Owner controls: edit, close or reopen, delete (with a second click to confirm). */
export function OwnerBar({ gigId, status }: { gigId: string; status: "open" | "closed" }) {
  const { busy, error, run, router } = useAction();
  const [sure, setSure] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <Link href={`/gigs/${gigId}/edit`} className="rounded-full border border-ink-200 px-3 py-1.5 font-medium text-ink-700 hover:bg-ink-50">Edit</Link>
      <button type="button" disabled={busy} onClick={() => run(() => call(`/api/gigs/${gigId}`, "PATCH", { status: status === "open" ? "closed" : "open" }))} className="rounded-full border border-ink-200 px-3 py-1.5 font-medium text-ink-700 hover:bg-ink-50 disabled:opacity-50">
        <Pending when={busy && !sure}>{status === "open" ? "Close gig" : "Reopen gig"}</Pending>
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => (sure ? run(() => call(`/api/gigs/${gigId}`, "DELETE"), () => router.push("/gigs")) : setSure(true))}
        className="rounded-full px-3 py-1.5 font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
      >
        <Pending when={busy && sure}>{sure ? "Yes, delete it" : "Delete"}</Pending>
      </button>
      {error && <span role="alert" className="text-xs text-rose-700">{error}</span>}
    </div>
  );
}

export function FlagGig({ gigId }: { gigId: string }) {
  const { busy, run } = useAction();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  if (done) return <span className="text-xs text-ink-500">{done}</span>;
  return open ? (
    <span className="flex flex-wrap items-center gap-2 text-xs">
      {["Scam or asks for payment", "Spam or advertising", "Not Salesforce work"].map((r) => (
        <button key={r} type="button" disabled={busy} onClick={() => run(() => call(`/api/gigs/${gigId}/report`, "POST", { reason: r }), () => setDone("Thanks. A moderator will take a look."))} className="rounded-full border border-ink-200 px-2.5 py-1 text-ink-700 hover:bg-ink-50">
          {r}
        </button>
      ))}
    </span>
  ) : (
    <button type="button" onClick={() => setOpen(true)} className="text-xs text-ink-500 hover:text-rose-700">Flag this gig</button>
  );
}

export function ProposalForm({ gigId, hourly }: { gigId: string; hourly: boolean }) {
  const { busy, error, run } = useAction();
  const [note, setNote] = useState("");
  const [price, setPrice] = useState("");
  const [timeline, setTimeline] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(() => call(`/api/gigs/${gigId}/proposals`, "POST", { note, price: Number(price), timeline }));
      }}
      className="space-y-4"
    >
      <h2 className="text-xl font-semibold">Send a proposal</h2>
      <p className="text-sm text-ink-500">Say how you&apos;d approach it and what you&apos;ve done that&apos;s similar. Your points, exam passes and answers show on your profile.</p>
      <Editor value={note} onChange={setNote} label="Your proposal" rows={8} placeholder="Approach, similar work, questions about scope…" />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className="block text-sm font-semibold">{hourly ? "Your rate per hour (₹)" : "Your price (₹)"}</span>
          <input type="number" min={1} value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-lg border border-ink-200 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
        </label>
        <label className="space-y-1.5">
          <span className="block text-sm font-semibold">Timeline</span>
          <input value={timeline} onChange={(e) => setTimeline(e.target.value)} maxLength={GIG_LIMITS.timeline} placeholder="e.g. 5 working days" className="w-full rounded-lg border border-ink-200 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
        </label>
      </div>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <button disabled={busy || note.trim().length < GIG_LIMITS.note.min || !price} className="rounded-full bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50">
        <Pending when={busy}>{busy ? "Sending…" : "Send proposal"}</Pending>
      </button>
    </form>
  );
}

const statusTone: Record<ProposalStatus, string> = {
  sent: "bg-ink-50 text-ink-700",
  shortlisted: "bg-brand-50 text-brand-700",
  declined: "bg-rose-50 text-rose-700",
  hired: "bg-emerald-600 text-white",
  withdrawn: "bg-ink-100 text-ink-500",
};

export function StatusPill({ status }: { status: ProposalStatus }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusTone[status]}`}>{proposalStatusLabel[status]}</span>;
}

const moveLabel: Partial<Record<ProposalStatus, string>> = { shortlisted: "Shortlist", declined: "Decline", hired: "Hire", sent: "Move back" };

/** Owner: status buttons. Applicant: withdraw. */
export function ProposalControls({ proposalId, status, role }: { proposalId: string; status: ProposalStatus; role: "owner" | "applicant" }) {
  const { busy, error, run } = useAction();
  const moves: ProposalStatus[] = role === "owner" ? ownerMoves[status] : status === "hired" || status === "withdrawn" ? [] : ["withdrawn"];
  if (!moves.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {moves.map((m) => (
        <button
          key={m}
          type="button"
          disabled={busy}
          onClick={() => run(() => call(`/api/proposals/${proposalId}`, "PATCH", { status: m }))}
          className={`rounded-full px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
            m === "hired" ? "bg-emerald-600 text-white hover:bg-emerald-700" : m === "declined" || m === "withdrawn" ? "text-rose-700 hover:bg-rose-50" : "border border-ink-200 text-ink-700 hover:bg-ink-50"
          }`}
        >
          {m === "withdrawn" ? "Withdraw proposal (final)" : moveLabel[m]}
        </button>
      ))}
      {error && <span role="alert" className="text-xs text-rose-700">{error}</span>}
    </div>
  );
}

/** The private conversation on one proposal. */
export function MessageThread({ proposalId, messages, otherName, canSend }: { proposalId: string; messages: MessageView[]; otherName: string; canSend: boolean }) {
  const { busy, error, run } = useAction();
  const [body, setBody] = useState("");
  return (
    <section aria-label={`Messages with ${otherName}`} className="space-y-3">
      <h3 className="text-sm font-semibold">Messages with {otherName}</h3>
      {messages.length === 0 ? (
        <p className="text-sm text-ink-500">No messages yet. Ask about scope, access or timing here.</p>
      ) : (
        <ol className="space-y-2">
          {messages.map((m) => (
            <li key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2 text-sm ${m.mine ? "rounded-br-sm bg-brand-600 text-white" : "rounded-bl-sm bg-ink-50 text-ink-900"}`}>
                {m.body}
                <span className={`mt-1 block text-[10px] ${m.mine ? "text-white/70" : "text-ink-500"}`}>{ago(m.createdAt)}</span>
              </div>
            </li>
          ))}
        </ol>
      )}
      {canSend && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(() => call(`/api/proposals/${proposalId}/messages`, "POST", { body }), () => setBody(""));
          }}
          className="flex items-end gap-2"
        >
          <label htmlFor={`msg-${proposalId}`} className="sr-only">Message</label>
          <textarea
            id={`msg-${proposalId}`}
            rows={2}
            value={body}
            maxLength={GIG_LIMITS.message.max}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && body.trim()) {
                e.preventDefault();
                run(() => call(`/api/proposals/${proposalId}/messages`, "POST", { body }), () => setBody(""));
              }
            }}
            placeholder="Write a message (Ctrl+Enter to send)"
            className="min-w-0 flex-1 resize-y rounded-lg border border-ink-200 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
          <button disabled={busy || !body.trim()} className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">Send</button>
        </form>
      )}
      {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
    </section>
  );
}

