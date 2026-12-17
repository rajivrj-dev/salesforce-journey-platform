"use client";

import { useCallback, useEffect, useState } from "react";
import { Snowflake } from "@/components/engagement/icons";

type Settings = {
  emailAvailable: boolean;
  pushAvailable: boolean;
  vapidPublicKey: string | null;
  email: "off" | "pending" | "on";
  pushDevices: number;
};

const pushSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

function urlBase64ToUint8Array(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function call(path: string, method: string, body?: unknown): Promise<Settings> {
  const res = await fetch(path, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.message ?? "Something went wrong. Try again.");
  return json as Settings;
}

/** Reminder settings for the signed-in learner, plus this browser's push state. */
function useReminders() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [thisBrowser, setThisBrowser] = useState<PushSubscription | null>(null);
  const [busy, setBusy] = useState<"email" | "push" | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    call("/api/reminders", "GET")
      .then(setSettings)
      .catch(() => setSettings(null));
    if (pushSupported())
      navigator.serviceWorker
        .getRegistration("/")
        .then((reg) => reg?.pushManager.getSubscription())
        .then((s) => setThisBrowser(s ?? null))
        .catch(() => {});
  }, []);

  const run = useCallback(async (kind: "email" | "push", fn: () => Promise<Settings>, ok?: string) => {
    setBusy(kind);
    setMessage(null);
    try {
      setSettings(await fn());
      if (ok) setMessage({ ok: true, text: ok });
    } catch (e) {
      setMessage({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }, []);

  const emailOn = () =>
    run("email", () => call("/api/reminders", "POST", { action: "email-on" }), "Check your inbox: click the link we sent to switch email reminders on.");
  const emailOff = () => run("email", () => call("/api/reminders", "POST", { action: "email-off" }), "Email reminders are off.");

  const pushOn = () =>
    run(
      "push",
      async () => {
        if (!settings?.vapidPublicKey || !pushSupported()) throw new Error("This browser can't show reminders.");
        const permission = await Notification.requestPermission();
        if (permission !== "granted") throw new Error("Notifications are blocked for this site. Allow them in your browser settings, then try again.");
        const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        await navigator.serviceWorker.ready;
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(settings.vapidPublicKey) }));
        const out = await call("/api/reminders/push", "POST", { subscription: sub.toJSON() });
        setThisBrowser(sub);
        return out;
      },
      "Reminders are on in this browser.",
    );

  const pushOff = () =>
    run(
      "push",
      async () => {
        const sub = thisBrowser;
        const out = await call("/api/reminders/push", "DELETE", { endpoint: sub?.endpoint });
        await sub?.unsubscribe().catch(() => {});
        setThisBrowser(null);
        return out;
      },
      "Reminders are off in this browser.",
    );

  return { settings, thisBrowser, busy, message, emailOn, emailOff, pushOn, pushOff, pushSupported: pushSupported() };
}

const btn = "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition disabled:opacity-50";
const Spin = () => <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" aria-hidden />;

/** The full reminders panel (settings page). */
export function ReminderControls() {
  const r = useReminders();
  const s = r.settings;
  if (!s) return <p className="text-sm text-ink-500">Loading…</p>;
  if (!s.emailAvailable && !s.pushAvailable)
    return <p className="text-sm text-ink-500">Reminders aren&apos;t switched on for this site yet.</p>;
  return (
    <div className="space-y-4">
      {s.pushAvailable && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-medium text-ink-900">Browser notifications</p>
            <p className="text-sm text-ink-500">
              {!r.pushSupported
                ? "This browser can't show notifications. On iPhone, add the site to your Home Screen first."
                : r.thisBrowser
                  ? "On for this browser."
                  : s.pushDevices > 0
                    ? `On for ${s.pushDevices} other ${s.pushDevices === 1 ? "browser" : "browsers"}.`
                    : "Off."}
            </p>
          </div>
          {r.pushSupported &&
            (r.thisBrowser ? (
              <button onClick={r.pushOff} disabled={r.busy !== null} className={`${btn} border border-ink-200 text-ink-700`}>
                {r.busy === "push" && <Spin />} Turn off here
              </button>
            ) : (
              <button onClick={r.pushOn} disabled={r.busy !== null} className={`${btn} bg-brand-600 text-white hover:bg-brand-700`}>
                {r.busy === "push" && <Spin />} Turn on here
              </button>
            ))}
        </div>
      )}
      {s.emailAvailable && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-medium text-ink-900">Email</p>
            <p className="text-sm text-ink-500">
              {s.email === "on" ? "On." : s.email === "pending" ? "Waiting for you to click the link we emailed." : "Off."}
            </p>
          </div>
          {s.email === "off" ? (
            <button onClick={r.emailOn} disabled={r.busy !== null} className={`${btn} bg-brand-600 text-white hover:bg-brand-700`}>
              {r.busy === "email" && <Spin />} Turn on
            </button>
          ) : (
            <div className="flex gap-2">
              {s.email === "pending" && (
                <button onClick={r.emailOn} disabled={r.busy !== null} className={`${btn} border border-ink-200 text-ink-700`}>
                  {r.busy === "email" && <Spin />} Resend link
                </button>
              )}
              <button onClick={r.emailOff} disabled={r.busy !== null} className={`${btn} border border-ink-200 text-ink-700`}>
                Turn off
              </button>
            </div>
          )}
        </div>
      )}
      {r.message && (
        <p role="status" className={`text-sm ${r.message.ok ? "text-emerald-700" : "text-red-600"}`}>
          {r.message.text}
        </p>
      )}
    </div>
  );
}

/** A compact nudge to switch reminders on (daily challenge results). Hidden when reminders are on or unavailable. */
export function ReminderPromptInner() {
  const r = useReminders();
  const s = r.settings;
  if (!s || (!s.emailAvailable && !s.pushAvailable)) return <StreakTip />;
  const on = r.thisBrowser || s.email === "on";
  if (on && !r.message) return <StreakTip />;
  const usePush = s.pushAvailable && r.pushSupported;
  return (
    <div className="rounded-2xl border border-brand-100 bg-brand-50/60 p-5">
      <p className="font-semibold text-ink-900">Don&apos;t lose your streak</p>
      <p className="mt-1 text-sm text-ink-500">Get one reminder in the evening, only on days you haven&apos;t practised yet.</p>
      {!on && (
        <div className="mt-3 flex flex-wrap gap-2">
          {usePush && (
            <button onClick={r.pushOn} disabled={r.busy !== null} className={`${btn} bg-brand-600 text-white hover:bg-brand-700`}>
              {r.busy === "push" && <Spin />} Remind me here
            </button>
          )}
          {s.emailAvailable && s.email === "off" && (
            <button
              onClick={r.emailOn}
              disabled={r.busy !== null}
              className={`${btn} ${usePush ? "border border-ink-200 text-ink-700" : "bg-brand-600 text-white hover:bg-brand-700"}`}
            >
              {r.busy === "email" && <Spin />} Email me
            </button>
          )}
        </div>
      )}
      {r.message && (
        <p role="status" className={`mt-2 text-sm ${r.message.ok ? "text-emerald-700" : "text-red-600"}`}>
          {r.message.text}
        </p>
      )}
    </div>
  );
}

function StreakTip() {
  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-5">
      <p className="flex items-center gap-2 font-semibold text-ink-900">
        <Snowflake className="h-4 w-4 text-sky-600" /> How streaks count
      </p>
      <p className="mt-1 text-sm text-ink-500">
        Any lesson, lab or daily challenge counts for the day, in your own time zone. The daily challenge is the quickest way to keep it.
      </p>
    </div>
  );
}
