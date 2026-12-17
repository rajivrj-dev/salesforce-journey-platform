import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { isAuthConfigured } from "@/lib/auth";
import { FOUNDING_GRACE_DAYS, PLANS, RENEWAL_GRACE_DAYS, type PlanId, type PlanStatus } from "@/lib/billing-rules";
import { isBillingEnabled, publicKeyId, razorpay, RazorpayError, subscriptionSignatureOk, type RzpSubscription } from "@/lib/razorpay";

const { appSetting, subscription, user } = schema;
const DAY = 86_400_000;

export class BillingError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

/* Launch date: founding members are everyone who joined before it. */

let launchCache: Date | undefined;

/**
 * When Pro launched: PRO_LAUNCH_AT if set, else the first time this deployment ran with billing on
 * (stored once, so every instance agrees and a redeploy doesn't move it). null while billing is off.
 */
export async function launchAt(): Promise<Date | null> {
  if (!isBillingEnabled()) return null;
  const fromEnv = process.env.PRO_LAUNCH_AT ? new Date(process.env.PRO_LAUNCH_AT) : null;
  if (fromEnv && !Number.isNaN(fromEnv.getTime())) return fromEnv;
  if (launchCache) return launchCache;
  const db = getDb();
  await db.insert(appSetting).values({ key: "pro_launch_at", value: new Date().toISOString() }).onConflictDoNothing();
  const [row] = await db.select({ value: appSetting.value }).from(appSetting).where(eq(appSetting.key, "pro_launch_at"));
  launchCache = new Date(row.value);
  return launchCache;
}

const adminEmails = () =>
  new Set(
    (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );

const OPEN: PlanStatus = { billing: false, pro: true, source: "open", until: null, subscription: null };

/** The member's plan. One query for the account and its latest subscription. */
export async function planStatus(userId: string, now = new Date()): Promise<PlanStatus> {
  if (!isBillingEnabled() || !isAuthConfigured()) return OPEN;
  const db = getDb();
  const [[u], subs, launch] = await Promise.all([
    db.select({ createdAt: user.createdAt, email: user.email }).from(user).where(eq(user.id, userId)),
    // A member has a handful of rows at most (one per checkout started).
    db.select().from(subscription).where(eq(subscription.userId, userId)).orderBy(desc(subscription.createdAt)).limit(20),
    launchAt(),
  ]);
  // The newest subscription that got past checkout is the one to show and manage.
  const shown = subs.find((s) => s.status !== "created");
  // Access comes from whichever subscription paid furthest ahead.
  const paid = subs.reduce<Date | null>((m, s) => (s.paidUntil && (!m || s.paidUntil > m) ? s.paidUntil : m), null);
  const base: PlanStatus = {
    billing: true,
    pro: false,
    source: null,
    until: null,
    subscription: shown ? { plan: shown.plan, status: shown.status, cancelled: shown.cancelAtPeriodEnd } : null,
  };
  if (!u) return base;
  if (adminEmails().has(u.email.toLowerCase())) return { ...base, pro: true, source: "admin" };

  const paidEnd = paid ? new Date(paid.getTime() + RENEWAL_GRACE_DAYS * DAY) : null;
  const foundingEnd = launch && u.createdAt < launch ? new Date(launch.getTime() + FOUNDING_GRACE_DAYS * DAY) : null;
  const best = [
    paidEnd && paidEnd > now ? { source: "subscription" as const, end: paid! } : null,
    foundingEnd && foundingEnd > now ? { source: "founding" as const, end: foundingEnd } : null,
  ]
    .filter((x) => x !== null)
    .sort((a, b) => b.end.getTime() - a.end.getTime())[0];
  return best ? { ...base, pro: true, source: best.source, until: best.end.toISOString() } : base;
}

export const hasPro = async (userId: string) => (await planStatus(userId)).pro;

/** Throws a 402 for members without Pro. Use in every API that serves or records Pro content. */
export async function requirePro(userId: string) {
  if (!(await hasPro(userId))) throw new BillingError("This is part of Pro. Upgrade to unlock it.", 402);
}

/* Plans and subscriptions */

/** The Razorpay plan id for a price, created on first use and remembered. Changing a price creates a new plan. */
async function razorpayPlanId(planId: PlanId): Promise<string> {
  const p = PLANS[planId];
  const key = `rzp_plan:${p.period}:${p.rupees}`;
  const db = getDb();
  const [row] = await db.select({ value: appSetting.value }).from(appSetting).where(eq(appSetting.key, key));
  if (row) return row.value;
  const created = await razorpay<{ id: string }>("POST", "/plans", {
    period: p.period,
    interval: 1,
    item: { name: `Salesforce Journey Pro (${p.label})`, amount: p.rupees * 100, currency: "INR", description: p.note },
  });
  await db.insert(appSetting).values({ key, value: created.id }).onConflictDoNothing();
  const [again] = await db.select({ value: appSetting.value }).from(appSetting).where(eq(appSetting.key, key));
  return again.value;
}

export type CheckoutStart = { keyId: string; subscriptionId: string; plan: PlanId; name: string; email: string; startsLater: boolean };

/** Creates a Razorpay subscription for the checkout widget. */
export async function startSubscription(userId: string, planId: unknown): Promise<CheckoutStart> {
  if (!isBillingEnabled()) throw new BillingError("Payments aren't switched on yet.", 503);
  if (planId !== "monthly" && planId !== "yearly") throw new BillingError("Pick monthly or yearly.");
  const db = getDb();
  // Any subscription that will still charge (active, retrying, or waiting to start after a grace)
  // blocks a second one, whatever source currently gives the member Pro.
  const [live] = await db
    .select({ id: subscription.id })
    .from(subscription)
    .where(and(eq(subscription.userId, userId), inArray(subscription.status, LIVE_STATUSES), eq(subscription.cancelAtPeriodEnd, false)))
    .limit(1);
  if (live) throw new BillingError("You already have a Pro subscription. It renews automatically.", 409);
  const status = await planStatus(userId);
  const [u] = await db.select({ name: user.name, email: user.email }).from(user).where(eq(user.id, userId));
  if (!u) throw new BillingError("Account not found.", 404);

  // Founding members and members who cancelled keep what they have: billing starts when it ends.
  const until = status.until ? new Date(status.until) : null;
  const startsLater = Boolean(until && until.getTime() > Date.now() + DAY);
  const sub = await razorpay<RzpSubscription>("POST", "/subscriptions", {
    plan_id: await razorpayPlanId(planId),
    total_count: planId === "monthly" ? 120 : 10,
    quantity: 1,
    customer_notify: 1,
    ...(startsLater ? { start_at: Math.floor(until!.getTime() / 1000) } : {}),
    // An unpaid checkout can't be completed after a day.
    expire_by: Math.floor(Date.now() / 1000) + 86_400,
    notes: { user_id: userId, plan: planId },
  });
  await db.insert(subscription).values({ id: sub.id, userId, plan: planId, status: sub.status });
  return { keyId: publicKeyId(), subscriptionId: sub.id, plan: planId, name: u.name, email: u.email, startsLater };
}

/** Statuses of a subscription that will still charge the member. */
const LIVE_STATUSES = ["active", "authenticated", "pending"];

/** Statuses in which Razorpay has charged for the current period. */
const PAID_STATUSES = new Set(["active", "completed"]);

/**
 * Stores what Razorpay says about a subscription. Only the subscription's own row changes, and
 * paidUntil never moves backwards (webhooks can arrive out of order).
 */
export async function applySubscription(entity: RzpSubscription, opts: { provisional?: boolean } = {}) {
  const db = getDb();
  const [row] = await db.select().from(subscription).where(eq(subscription.id, entity.id));
  if (!row) return null;
  let paidUntil = row.paidUntil;
  const end = entity.current_end ? new Date(entity.current_end * 1000) : null;
  if (end && PAID_STATUSES.has(entity.status) && (!paidUntil || end > paidUntil)) paidUntil = end;
  // Checkout just succeeded and its signature checked out, but Razorpay hasn't filled in the period yet:
  // give a day so the member gets in now; the subscription.charged webhook sets the real date.
  // Only for a subscription that starts now and is live: not one deferred to after a grace period,
  // and not one that was cancelled or halted (a replayed checkout response must not reopen it).
  const startsNow = !entity.start_at || entity.start_at * 1000 <= Date.now() + 60_000;
  if (opts.provisional && !paidUntil && startsNow && (entity.status === "active" || entity.status === "authenticated"))
    paidUntil = new Date(Date.now() + DAY);
  const [updated] = await db
    .update(subscription)
    .set({
      status: entity.status,
      paidUntil,
      cancelAtPeriodEnd: entity.status === "cancelled" ? true : row.cancelAtPeriodEnd,
      updatedAt: new Date(),
    })
    .where(eq(subscription.id, entity.id))
    .returning();
  return updated;
}

/** Checkout's success callback: check the signature against the subscription we created, then refresh it. */
export async function confirmSubscription(userId: string, body: Record<string, unknown>) {
  const { razorpay_payment_id: paymentId, razorpay_subscription_id: subId, razorpay_signature: signature } = body;
  if (typeof paymentId !== "string" || typeof subId !== "string") throw new BillingError("Missing payment details.");
  const db = getDb();
  const [row] = await db
    .select()
    .from(subscription)
    .where(and(eq(subscription.id, subId), eq(subscription.userId, userId)));
  if (!row || !subscriptionSignatureOk(paymentId, row.id, signature)) throw new BillingError("We couldn't verify that payment.", 400);
  const entity = await razorpay<RzpSubscription>("GET", `/subscriptions/${encodeURIComponent(row.id)}`);
  await applySubscription(entity, { provisional: true });
  return planStatus(userId);
}

/** Stops renewal at the end of the paid period. Access continues until then. */
export async function cancelSubscription(userId: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(subscription)
    .where(and(eq(subscription.userId, userId), inArray(subscription.status, LIVE_STATUSES), eq(subscription.cancelAtPeriodEnd, false)))
    .orderBy(desc(subscription.updatedAt))
    .limit(1);
  if (!row) throw new BillingError("There's no active subscription to cancel.", 404);
  // Not yet charged (it starts after a founding grace): cancel outright, nothing has been paid.
  const atCycleEnd = row.status !== "authenticated";
  try {
    const entity = await razorpay<RzpSubscription>("POST", `/subscriptions/${encodeURIComponent(row.id)}/cancel`, { cancel_at_cycle_end: atCycleEnd ? 1 : 0 });
    await db.update(subscription).set({ cancelAtPeriodEnd: true, status: entity.status, updatedAt: new Date() }).where(eq(subscription.id, row.id));
  } catch (e) {
    if (e instanceof RazorpayError) throw new BillingError(e.message, e.status);
    throw e;
  }
  return planStatus(userId);
}

/** Records a webhook event id; false when it was already handled. */
export async function claimEvent(id: string, event: string) {
  const rows = await getDb().insert(schema.billingEvent).values({ id, event }).onConflictDoNothing().returning({ id: schema.billingEvent.id });
  return rows.length > 0;
}

/** Lets Razorpay redeliver an event whose handling failed. */
export async function releaseEvent(id: string) {
  await getDb().delete(schema.billingEvent).where(eq(schema.billingEvent.id, id));
}
