"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

/**
 * Asks for a click before acting, so link scanners in mail systems that open every link
 * can't confirm or cancel reminders on their own.
 */
export default function ReminderLink() {
  const params = useSearchParams();
  const confirm = params.get("confirm");
  const unsubscribe = params.get("unsubscribe");
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [error, setError] = useState("");

  const kind = confirm ? "confirm" : unsubscribe ? "unsubscribe" : null;
  if (!kind)
    return (
      <p className="text-ink-500">
        Manage reminders in your{" "}
        <Link href="/settings" className="font-semibold text-brand-700 hover:underline">
          account settings
        </Link>
        .
      </p>
    );

  const go = async () => {
    setState("busy");
    try {
      const res = await fetch(`/api/reminders/${kind}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: confirm ?? unsubscribe }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message ?? "That didn't work. Try again.");
      setState("done");
    } catch (e) {
      setError((e as Error).message);
      setState("error");
    }
  };

  const copy =
    kind === "confirm"
      ? { title: "Turn on streak reminders?", body: "We'll email you once in the evening, only on days your streak is about to break.", cta: "Turn on reminders", done: "Done. Email reminders are on." }
      : { title: "Stop email reminders?", body: "You won't get streak reminders by email any more. You can turn them back on in settings.", cta: "Turn off email reminders", done: "Done. Email reminders are off." };

  return (
    <section className="space-y-4 rounded-2xl border border-ink-100 bg-white p-6 text-center shadow-sm">
      <h1 className="text-xl font-semibold text-ink-900">{state === "done" ? copy.done : copy.title}</h1>
      {state !== "done" && <p className="text-sm text-ink-500">{copy.body}</p>}
      {state === "error" && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {state === "done" ? (
        <Link href="/daily" className="inline-block rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white">
          Take today&apos;s challenge
        </Link>
      ) : (
        <button
          onClick={go}
          disabled={state === "busy"}
          aria-busy={state === "busy"}
          className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {state === "busy" && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />}
          {copy.cta}
        </button>
      )}
    </section>
  );
}
