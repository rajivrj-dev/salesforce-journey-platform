"use client";

import Link from "next/link";
import { useAppRouter } from "@/lib/use-app-router";
import { useState, type ReactNode } from "react";
import { authClient } from "@/lib/auth-client";
import { useProgress } from "@/components/progress-provider";
import { LogoLoader } from "@/components/logo-loader";
import { Pending } from "@/components/spinner";
import { ReminderControls } from "@/components/engagement/reminders-client";

const input = "w-full rounded-md border border-ink-200 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none";
const primary = "rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50";

type Status = { ok: boolean; text: string } | null;

export default function SettingsView() {
  const p = useProgress();
  if (!p.loaded) return <LogoLoader size="section" className="min-h-96" />;
  if (!p.signedIn)
    return (
      <p className="text-ink-500">
        <Link href="/login" className="font-semibold text-brand-600 hover:underline">
          Sign in
        </Link>{" "}
        to change your account settings.
      </p>
    );

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Account settings</h1>
        <p className="mt-2 text-ink-500">Signed in as {p.user?.email}.</p>
      </header>
      <NameForm current={p.user?.name ?? ""} />
      <PasswordForm />
      <Card title="Streak reminders" blurb="At most one reminder a day, only when your streak is at risk. Nothing else.">
        <ReminderControls />
      </Card>
      <SignOutCard />
    </div>
  );
}

function Card({ title, blurb, children }: { title: string; blurb: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-ink-100 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-ink-500">{blurb}</p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Message({ status }: { status: Status }) {
  if (!status) return null;
  return (
    <p role="status" className={`text-sm ${status.ok ? "text-emerald-700" : "text-red-600"}`}>
      {status.text}
    </p>
  );
}

function NameForm({ current }: { current: string }) {
  const [name, setName] = useState(current);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const trimmed = name.trim();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!trimmed || trimmed === current) return;
    setBusy(true);
    setStatus(null);
    const res = await authClient.updateUser({ name: trimmed });
    setBusy(false);
    setStatus(res.error ? { ok: false, text: res.error.message ?? "Could not save your name." } : { ok: true, text: "Name saved." });
  }

  return (
    <Card title="Display name" blurb="Shown in the header and on the global leaderboard.">
      <form onSubmit={save} className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <label className="flex-1">
          <span className="sr-only">Display name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required className={input} autoComplete="nickname" />
        </label>
        <button disabled={busy || !trimmed || trimmed === current} className={primary}>
          <Pending when={busy}>{busy ? "Saving…" : "Save name"}</Pending>
        </button>
      </form>
      <div className="mt-2">
        <Message status={status} />
      </div>
    </Card>
  );
}

function PasswordForm() {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const currentPassword = String(data.get("current") ?? "");
    const newPassword = String(data.get("next") ?? "");
    if (newPassword !== String(data.get("confirm") ?? "")) {
      setStatus({ ok: false, text: "The new passwords don't match." });
      return;
    }
    setBusy(true);
    setStatus(null);
    const res = await authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true });
    setBusy(false);
    if (res.error) {
      setStatus({ ok: false, text: res.error.message ?? "Could not change your password." });
      return;
    }
    form.reset();
    setStatus({ ok: true, text: "Password changed. Other devices have been signed out." });
  }

  return (
    <Card title="Password" blurb="Changing it signs you out everywhere else. Accounts made with Google or GitHub have no password here.">
      <form onSubmit={save} className="space-y-3">
        <input name="current" type="password" placeholder="Current password" autoComplete="current-password" required className={input} />
        <input name="next" type="password" placeholder="New password (8+ characters)" autoComplete="new-password" minLength={8} required className={input} />
        <input name="confirm" type="password" placeholder="Repeat new password" autoComplete="new-password" minLength={8} required className={input} />
        <Message status={status} />
        <button disabled={busy} className={primary}>
          <Pending when={busy}>{busy ? "Saving…" : "Change password"}</Pending>
        </button>
      </form>
    </Card>
  );
}

function SignOutCard() {
  const router = useAppRouter();
  const [saving, setBusy] = useState(false);
  // Stays true until the refreshed page has rendered, not just until the request returns.
  const busy = saving || router.pending;
  const [failed, setFailed] = useState(false);
  return (
    <Card title="Log out" blurb="Your progress stays saved to your account.">
      <button
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setFailed(false);
          const ok = await authClient.signOut().then((r) => !r.error, () => false);
          setBusy(false);
          if (!ok) return setFailed(true);
          router.push("/");
          router.refresh();
        }}
        className="rounded-md border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
      >
        <Pending when={busy}>{busy ? "Logging out…" : "Log out"}</Pending>
      </button>
      {failed && <p role="alert" className="mt-2 text-sm text-red-600">Couldn&apos;t log out. Check your connection and try again.</p>}
    </Card>
  );
}
