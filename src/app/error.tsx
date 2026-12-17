"use client";

import Link from "next/link";
import { useEffect, useTransition } from "react";
import { LogoMark } from "@/components/logo-mark";
import { Pending } from "@/components/spinner";

/**
 * A page failed to load (a network blip, a database hiccup). Keeps the header and footer,
 * explains in plain words, and retries in place with the spinner instead of a blank screen.
 * No error details are shown: they can leak internals and mean nothing to a learner.
 */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  const [pending, startTransition] = useTransition();
  useEffect(() => console.error(error), [error]);
  return (
    <div role="alert" className="mx-auto grid min-h-[55vh] max-w-md place-items-center text-center">
      <div className="flex flex-col items-center gap-4">
        <span className="rounded-[14px] shadow-lg shadow-brand-700/20">
          <LogoMark className="block h-12 w-12" />
        </span>
        <h1 className="text-2xl font-semibold text-ink-900">This page hit a snag</h1>
        <p className="text-ink-500">Your progress is safe. It&apos;s usually a brief connection problem, so trying again often works.</p>
        <div className="flex gap-3">
          <button
            type="button"
            disabled={pending}
            onClick={() => startTransition(() => retry())}
            className="rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60"
          >
            <Pending when={pending}>{pending ? "Trying again…" : "Try again"}</Pending>
          </button>
          <Link href="/" className="rounded-full border border-ink-200 px-5 py-2 text-sm font-semibold text-ink-700 hover:bg-ink-50">
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
