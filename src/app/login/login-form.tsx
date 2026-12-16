"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { useProgress } from "@/components/progress-provider";

const input =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";

export default function LoginForm() {
  const router = useRouter();
  const { authConfig, signedIn, user } = useProgress();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
          className="rounded-md border border-zinc-300 px-4 py-2 dark:border-zinc-700"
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
        ? await authClient.signUp.email({ email, password, name: String(form.get("name") ?? "").trim() || email.split("@")[0] })
        : await authClient.signIn.email({ email, password });
    setBusy(false);
    if (res.error) setError(res.error.message ?? "Something went wrong. Try again.");
    else router.push("/profile");
  }

  return (
    <div className="space-y-5">
      {!!authConfig?.providers.length && (
        <div className="space-y-2">
          {authConfig.providers.map((p) => (
            <button
              key={p}
              onClick={() => authClient.signIn.social({ provider: p, callbackURL: "/profile" })}
              className="w-full rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
            >
              Continue with {p === "google" ? "Google" : "GitHub"}
            </button>
          ))}
          <p className="text-center text-xs text-zinc-500">or use email</p>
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
        <button disabled={busy} className="w-full rounded-md bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-50">
          {busy ? "Please wait…" : mode === "up" ? "Create account" : "Sign in"}
        </button>
      </form>
      <p className="text-center text-sm text-zinc-600 dark:text-zinc-400">
        {mode === "in" ? "New here? " : "Already have an account? "}
        <button onClick={() => setMode(mode === "in" ? "up" : "in")} className="text-sky-700 underline dark:text-sky-400">
          {mode === "in" ? "Create an account" : "Sign in"}
        </button>
      </p>
    </div>
  );
}
