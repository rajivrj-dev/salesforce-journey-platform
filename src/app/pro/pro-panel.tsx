"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { openCheckout, postJson } from "@/components/billing/razorpay-checkout";
import { usePlan, type Plan } from "@/components/billing/use-plan";
import { LogoLoader } from "@/components/logo-loader";
import { Pending } from "@/components/spinner";
import { inr, PLANS, type PlanId } from "@/lib/billing-rules";
import { useAppRouter } from "@/lib/use-app-router";

const date = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

type Checkout = { keyId: string; subscriptionId: string; plan: PlanId; name: string; email: string; startsLater: boolean };

/** Where the member stands, the two plans, and checkout. */
export function ProPanel() {
  const { plan, update } = usePlan();
  const locked = useSearchParams().get("locked");
  const router = useAppRouter();
  const [busy, setBusy] = useState<PlanId | "cancel" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  if (!plan) return <LogoLoader size="section" className="min-h-72" />;

  async function subscribe(id: PlanId) {
    setBusy(id);
    setError(null);
    try {
      const c = await postJson<Checkout>("/api/billing/subscribe", { plan: id });
      const r = await openCheckout({
        key: c.keyId,
        subscription_id: c.subscriptionId,
        name: "Salesforce Journey",
        description: `Pro membership (${PLANS[id].label.toLowerCase()})`,
        prefill: { name: c.name, email: c.email },
      });
      if (!r) return;
      const next = await postJson<Plan>("/api/billing/verify", r);
      update({ ...next, signedIn: true });
      setDone(c.startsLater ? "You're subscribed. Billing starts when your current Pro access ends." : "Welcome to Pro. Every level is open now.");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function cancel() {
    if (!window.confirm("Stop renewing Pro? You keep it until the end of the period you've paid for.")) return;
    setBusy("cancel");
    setError(null);
    try {
      const next = await postJson<Plan>("/api/billing/cancel");
      update({ ...next, signedIn: true });
      setDone("Renewal cancelled. You keep Pro until the date shown.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const subscribed = plan.source === "subscription" || (plan.subscription && ["active", "authenticated", "pending"].includes(plan.subscription.status));
  const canSubscribe = plan.billing && plan.signedIn && plan.source !== "admin" && (!subscribed || plan.subscription?.cancelled);

  return (
    <section aria-label="Your plan" className="space-y-6">
      {locked && plan.billing && !plan.pro && (
        <p className="rounded-2xl border border-gold-400/60 bg-gold-100 p-4 text-sm text-ink-900" role="status">
          🔒 That page is part of Pro. Pick a plan below to open it{plan.signedIn ? "" : " (sign in first)"}.
        </p>
      )}
      {done && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-green-200 bg-green-50 p-4 text-sm text-green-900" role="status">
          <span>{done}</span>
          {locked ? (
            <Link href={/^\/[a-z0-9-][a-z0-9/-]*$/.test(locked) ? locked : "/path"} className="font-semibold underline">
              Back to where you were →
            </Link>
          ) : (
            <Link href="/path" className="font-semibold underline">
              Go to the courses →
            </Link>
          )}
        </div>
      )}
      {error && (
        <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      <StatusCard plan={plan} busy={busy === "cancel"} onCancel={cancel} />

      <div className="grid gap-4 md:grid-cols-2">
        {(Object.keys(PLANS) as PlanId[]).map((id) => {
          const p = PLANS[id];
          const yearly = id === "yearly";
          return (
            <div key={id} className={`relative flex flex-col rounded-3xl border bg-white p-6 sm:p-8 ${yearly ? "border-2 border-gold-400 shadow-lg shadow-gold-400/10" : "border-ink-100"}`}>
              {yearly && <span className="absolute -top-3 left-6 rounded-full bg-gold-400 px-3 py-1 text-xs font-semibold text-ink-900">Best value</span>}
              <p className="text-sm font-semibold uppercase tracking-wider text-ink-500">{p.label}</p>
              <p className="mt-3 font-display text-4xl font-semibold text-ink-900">
                {inr(p.rupees)}
                <span className="ml-1 text-base font-normal text-ink-500">/{yearly ? "year" : "month"}</span>
              </p>
              {yearly && <p className="mt-1 text-sm text-ink-500">About {inr(Math.round(p.rupees / 12))} a month</p>}
              <p className="mt-3 flex-1 text-sm text-ink-500">{p.note}</p>
              <div className="mt-6">
                {!plan.billing ? (
                  <p className="rounded-xl bg-ink-50 px-4 py-3 text-center text-sm text-ink-500">Coming soon. Everything is open while we launch.</p>
                ) : !plan.signedIn ? (
                  <Link href="/login?next=/pro" className="block rounded-full bg-brand-600 px-5 py-3 text-center font-semibold text-white hover:bg-brand-700">
                    Sign in to subscribe
                  </Link>
                ) : canSubscribe ? (
                  <button
                    type="button"
                    onClick={() => subscribe(id)}
                    disabled={busy !== null || router.pending}
                    className={`w-full rounded-full px-5 py-3 font-semibold transition disabled:opacity-60 ${yearly ? "bg-ink-900 text-white hover:bg-ink-700" : "bg-brand-600 text-white hover:bg-brand-700"}`}
                  >
                    <Pending when={busy === id}>{busy === id ? "Opening checkout…" : `Get Pro ${p.label.toLowerCase()}`}</Pending>
                  </button>
                ) : (
                  <p className="rounded-xl bg-ink-50 px-4 py-3 text-center text-sm text-ink-500">{plan.source === "admin" ? "Admins have Pro." : "You're subscribed."}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function StatusCard({ plan, busy, onCancel }: { plan: Plan; busy: boolean; onCancel: () => void }) {
  if (!plan.signedIn || !plan.billing) return null;
  const sub = plan.subscription;
  let title: string;
  let body: string;
  if (plan.source === "founding") {
    title = "You're a founding member";
    body = `Thanks for joining early: Pro is free for you until ${date(plan.until!)}. Subscribe any time and billing starts only after that date.`;
    if (sub && !sub.cancelled && sub.status === "authenticated") body = `Pro is free for you until ${date(plan.until!)}. Your ${sub.plan} plan starts billing after that.`;
  } else if (plan.source === "subscription") {
    title = sub?.cancelled ? "Pro, not renewing" : "You have Pro";
    body = sub?.cancelled ? `Your Pro access ends on ${date(plan.until!)}. Subscribe again any time to keep it.` : `Your ${sub?.plan ?? ""} plan renews on ${date(plan.until!)}.`;
    if (sub?.status === "pending") body = "Your last renewal didn't go through. Razorpay will retry in the next few days; update your payment method from the link in its email.";
  } else if (plan.source === "admin") {
    title = "Admin access";
    body = "Admins have every Pro feature.";
  } else {
    title = "You're on the free plan";
    body = sub?.status === "halted" ? "Your subscription stopped after several failed renewals. Subscribe again to get Pro back." : "Levels 0 and 1, the daily challenge and the community are all yours. Upgrade for the rest.";
  }
  const cancellable = sub && !sub.cancelled && ["active", "authenticated", "pending"].includes(sub.status);
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-ink-100 bg-white p-5">
      <div>
        <p className="font-semibold text-ink-900">
          {plan.pro && <span className="mr-2 rounded-full bg-gold-400 px-2 py-0.5 text-xs font-bold text-ink-900">PRO</span>}
          {title}
        </p>
        <p className="mt-1 text-sm text-ink-500">{body}</p>
      </div>
      {cancellable && (
        <button type="button" onClick={onCancel} disabled={busy} className="rounded-full border border-ink-200 px-4 py-2 text-sm font-semibold text-ink-700 hover:border-red-300 hover:text-red-700 disabled:opacity-60">
          <Pending when={busy}>Cancel renewal</Pending>
        </button>
      )}
    </div>
  );
}
