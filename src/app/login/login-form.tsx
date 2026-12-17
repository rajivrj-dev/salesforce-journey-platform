"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAppRouter } from "@/lib/use-app-router";
import { authClient } from "@/lib/auth-client";
import { useProgress } from "@/components/progress-provider";
import { Pending } from "@/components/spinner";

const input =
  "w-full rounded-md border border-ink-200 bg-white px-3 py-2 text-sm dark:border-ink-200 dark:bg-ink-50";

/** Only same-site paths, so ?next= can't send people to another site. */
function safeNext(v: string | null) {
  if (!v || !v.startsWith("/")) return "/";
  try {
    // Parse it the way the browser will: catches "//x", "/\\x" and tab/newline tricks like "/\t/x".
    const url = new URL(v, window.location.origin);
    return url.origin === window.location.origin ? url.pathname + url.search + url.hash : "/";
  } catch {
    return "/";
  }
}

export default function LoginForm({ initialMode = "in" }: { initialMode?: "in" | "up" }) {
  const router = useAppRouter();
  const nextParam = useSearchParams().get("next");
  const { authConfig, signedIn, user } = useProgress();
  const [mode, setMode] = useState<"in" | "up">(initialMode);
  const [error, setError] = useState<string | null>(null);
  const [saving, setBusy] = useState(false);
  // Stays true until the refreshed page has rendered, not just until the request returns.
  const busy = saving || router.pending;

  if (authConfig && !authConfig.enabled)
    return (
      <p className="rounded-md bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
        Sign-in isn&apos;t switched on for this site yet. Your progress is still saved in this browser.
      </p>
    );

  if (signedIn)
    return (
      <div className="space-y-4 text-center text-sm">
        <p>
          Signed in as <strong>{user?.name}</strong>.
        </p>
        <button
          onClick={async () => {
            await authClient.signOut();
            router.refresh();
          }}
          className="rounded-md border border-ink-200 px-4 py-2 dark:border-ink-200"
        >
          Sign out
        </button>
      </div>
    );

  async function submit(form: FormData) {
    setBusy(true);
    setError(null);
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");
    const res =
      mode === "up"
        ? await authClient.signUp.email({ email, password, name: String(form.get("name") ?? "").trim() || "Learner" })
        : await authClient.signIn.email({ email, password });
    setBusy(false);
    if (res.error) setError(res.error.message ?? "Something went wrong. Try again.");
    else {
      router.push(safeNext(nextParam));
      router.refresh();
    }
  }

  return (
    <div className="space-y-5">
      {!!authConfig?.providers.length && (
        <div className="space-y-2">
          {authConfig.providers.map((p) => (
            <button
              key={p}
              onClick={() => authClient.signIn.social({ provider: p, callbackURL: safeNext(nextParam) })}
              className="w-full rounded-md border border-ink-200 px-4 py-2 text-sm font-medium hover:bg-ink-50 dark:border-ink-200 dark:hover:bg-ink-50"
            >
              Continue with {p === "google" ? "Google" : "GitHub"}
            </button>
          ))}
          <p className="text-center text-xs text-ink-500">or use email</p>
        </div>
      )}
      <form action={submit} className="space-y-3">
        {mode === "up" && <input name="name" placeholder="Name shown on the leaderboard" className={input} maxLength={40} required />}
        <input name="email" type="email" placeholder="Email" autoComplete="email" className={input} required />
        <input
          name="password"
          type="password"
          placeholder="Password (8+ characters)"
          autoComplete={mode === "up" ? "new-password" : "current-password"}
          minLength={8}
          className={input}
          required
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={busy} className="w-full rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
          <Pending when={busy}>{busy ? "Please wait…" : mode === "up" ? "Create account" : "Sign in"}</Pending>
        </button>
      </form>
      <p className="text-center text-sm text-ink-500 dark:text-ink-500">
        {mode === "in" ? "New here? " : "Already have an account? "}
        <button onClick={() => setMode(mode === "in" ? "up" : "in")} className="text-brand-600 underline dark:text-brand-200">
          {mode === "in" ? "Create an account" : "Sign in"}
        </button>
      </p>
    </div>
  );
}
