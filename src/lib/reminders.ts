import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { and, eq, inArray, isNotNull, or, sql } from "drizzle-orm";
import webpush from "web-push";
import { getDb, schema } from "@/db";
import { dayKey, hourIn } from "@/lib/day";
import { NUDGE_FROM_HOUR, NUDGE_TO_HOUR } from "@/lib/engagement-rules";
import { applyFreezes, engagementRow } from "@/lib/engagement-store";
import { streakFrom } from "@/lib/streak";

/**
 * Streak reminders by email (Resend) and browser push (Web Push). Both are optional:
 * without their keys the options are hidden and nothing is sent.
 *
 *   Email: RESEND_API_KEY and REMINDER_EMAIL_FROM (e.g. "SF Journey <reminders@yourdomain.com>").
 *   Push:  NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY (npx web-push generate-vapid-keys),
 *          VAPID_SUBJECT (optional, "mailto:you@example.com").
 *   Job:   CRON_SECRET, so only Vercel Cron (or your scheduler) can run /api/cron/reminders.
 *
 * Email is double opt-in: turning it on sends a confirmation link, and nothing else is sent
 * until it is clicked, so nobody can sign someone else's address up for mail.
 */

const { memberEngagement, pushSubscription, user, completion } = schema;

export const emailAvailable = () => Boolean(process.env.RESEND_API_KEY && process.env.REMINDER_EMAIL_FROM);
export const pushAvailable = () => Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

export class ReminderError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

/* ---------- Signed links ---------- */

type Purpose = "confirm" | "unsubscribe";
const TOKEN_DAYS: Record<Purpose, number> = { confirm: 2, unsubscribe: 365 };

function secret() {
  const s = process.env.BETTER_AUTH_SECRET;
  if (!s) throw new ReminderError("Reminders aren't set up.", 404);
  return s;
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export function makeToken(purpose: Purpose, userId: string, now = Date.now()) {
  const exp = Math.floor(now / 1000) + TOKEN_DAYS[purpose] * 86_400;
  const body = `${purpose}.${userId}.${exp}`;
  return Buffer.from(`${body}.${sign(`reminders:${body}`)}`).toString("base64url");
}

/** The user id a token was signed for, or null when it is forged, expired or for another purpose. */
export function readToken(purpose: Purpose, token: unknown): string | null {
  if (typeof token !== "string" || token.length > 400) return null;
  const parts = Buffer.from(token, "base64url").toString().split(".");
  if (parts.length !== 4) return null;
  const [p, userId, exp, sig] = parts;
  if (p !== purpose || !/^\d+$/.test(exp) || Number(exp) * 1000 < Date.now()) return null;
  const want = Buffer.from(sign(`reminders:${p}.${userId}.${exp}`));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got) ? userId : null;
}

function siteUrl() {
  const fromEnv = process.env.BETTER_AUTH_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  return (fromEnv || "https://sfjourney.vercel.app").replace(/\/$/, "");
}

/* ---------- Senders ---------- */

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

async function sendEmail(to: string, subject: string, lines: string[], cta: { label: string; href: string }, unsubscribe?: string) {
  const html = `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;color:#1c2230">
${lines.map((l) => `<p style="font-size:15px;line-height:1.5">${escapeHtml(l)}</p>`).join("\n")}
<p><a href="${escapeHtml(cta.href)}" style="display:inline-block;background:#1f5fd6;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:600">${escapeHtml(cta.label)}</a></p>
${unsubscribe ? `<p style="font-size:12px;color:#6b7280">Don't want these? <a href="${escapeHtml(unsubscribe)}">Turn off email reminders</a>.</p>` : ""}
</div>`;
  const text = [...lines, `${cta.label}: ${cta.href}`, ...(unsubscribe ? [`Turn off email reminders: ${unsubscribe}`] : [])].join("\n\n");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: process.env.REMINDER_EMAIL_FROM,
      to: [to],
      subject,
      html,
      text,
      ...(unsubscribe
        ? { headers: { "List-Unsubscribe": `<${unsubscribe.replace("/reminders?", "/api/reminders/unsubscribe?")}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }
        : {}),
    }),
  });
  if (!res.ok) throw new Error(`resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

let vapidSet = false;
function vapid() {
  if (!vapidSet) {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || `${siteUrl()}/`,
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
      process.env.VAPID_PRIVATE_KEY!,
    );
    vapidSet = true;
  }
  return webpush;
}

/** Sends to every browser the member subscribed; drops subscriptions the push service says are gone. */
async function sendPush(userId: string, payload: { title: string; body: string; url: string }) {
  const db = getDb();
  const subs = await db.select().from(pushSubscription).where(eq(pushSubscription.userId, userId));
  let sent = 0;
  for (const s of subs) {
    try {
      await vapid().sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 6 * 3600 });
      sent++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await db.delete(pushSubscription).where(eq(pushSubscription.endpoint, s.endpoint));
      else console.error("[reminders] push failed", status);
    }
  }
  return sent;
}

/* ---------- Member settings ---------- */

export async function reminderSettings(userId: string) {
  const row = await engagementRow(userId);
  const [{ n }] = await getDb()
    .select({ n: sql<number>`count(*)::int` })
    .from(pushSubscription)
    .where(eq(pushSubscription.userId, userId));
  return {
    emailAvailable: emailAvailable(),
    pushAvailable: pushAvailable(),
    vapidPublicKey: pushAvailable() ? process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY! : null,
    email: row.emailReminders as "off" | "pending" | "on",
    pushDevices: n,
  };
}

const CONFIRM_RESEND_MS = 10 * 60_000;

/** Turning email on sends a confirmation link first (double opt-in). */
export async function requestEmailReminders(userId: string) {
  if (!emailAvailable()) throw new ReminderError("Email reminders aren't set up on this site yet.", 404);
  const row = await engagementRow(userId);
  if (row.emailReminders === "on") return;
  if (row.emailConfirmSentAt && Date.now() - row.emailConfirmSentAt.getTime() < CONFIRM_RESEND_MS)
    throw new ReminderError("We just sent a confirmation link. Check your inbox (and spam) for it.", 429);
  const db = getDb();
  const [u] = await db.select({ email: user.email, name: user.name }).from(user).where(eq(user.id, userId));
  if (!u) throw new ReminderError("Account not found.", 404);
  await db
    .update(memberEngagement)
    .set({ emailReminders: "pending", emailConfirmSentAt: new Date(), updatedAt: new Date() })
    .where(eq(memberEngagement.userId, userId));
  const link = `${siteUrl()}/reminders?confirm=${makeToken("confirm", userId)}`;
  try {
    await sendEmail(
    u.email,
    "Confirm your streak reminders",
    [`Hi ${u.name},`, "You asked SF Journey to email you when your learning streak is about to break. Confirm it's you to switch these on.", "If this wasn't you, ignore this email and nothing will be sent."],
    { label: "Turn on reminders", href: link },
    );
  } catch (e) {
    console.error("[reminders] confirmation email failed", e);
    await db
      .update(memberEngagement)
      .set({ emailReminders: row.emailReminders, emailConfirmSentAt: row.emailConfirmSentAt })
      .where(eq(memberEngagement.userId, userId));
    throw new ReminderError("We couldn't send the confirmation email. Try again in a few minutes.", 502);
  }
}

export async function confirmEmailReminders(token: unknown) {
  const userId = readToken("confirm", token);
  if (!userId) throw new ReminderError("This link has expired or isn't valid. Turn reminders on again from your settings.", 400);
  await getDb()
    .update(memberEngagement)
    .set({ emailReminders: "on", updatedAt: new Date() })
    .where(and(eq(memberEngagement.userId, userId), inArray(memberEngagement.emailReminders, ["pending", "on"])));
}

export async function setEmailOff(userId: string) {
  await getDb()
    .update(memberEngagement)
    .set({ emailReminders: "off", updatedAt: new Date() })
    .where(eq(memberEngagement.userId, userId));
}

export async function unsubscribeByToken(token: unknown) {
  const userId = readToken("unsubscribe", token);
  if (!userId) throw new ReminderError("This link isn't valid. You can turn reminders off in your settings.", 400);
  await setEmailOff(userId);
}

const B64URL = /^[A-Za-z0-9_-]{8,200}={0,2}$/;

/** Browser push services (Chrome/Edge/Opera, Firefox, Windows, Safari). The server only ever POSTs to these. */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/, /^web\.push\.apple\.com$/];

/** Saves a browser's push subscription for the member (the endpoint must be https). */
export async function savePushSubscription(userId: string, sub: unknown) {
  if (!pushAvailable()) throw new ReminderError("Push reminders aren't set up on this site yet.", 404);
  const s = sub as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
  const endpoint = s?.endpoint;
  const p256dh = s?.keys?.p256dh;
  const auth = s?.keys?.auth;
  if (typeof endpoint !== "string" || endpoint.length > 1000 || typeof p256dh !== "string" || typeof auth !== "string")
    throw new ReminderError("That browser subscription isn't valid.");
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    throw new ReminderError("That browser subscription isn't valid.");
  }
  if (url.protocol !== "https:" || url.port !== "" || !PUSH_HOSTS.some((h) => h.test(url.hostname)) || !B64URL.test(p256dh) || !B64URL.test(auth))
    throw new ReminderError("That browser subscription isn't valid.");
  const db = getDb();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(pushSubscription).where(eq(pushSubscription.userId, userId));
  if (n >= 10) throw new ReminderError("Reminders are on for 10 browsers already. Turn one off first.", 429);
  await db
    .insert(pushSubscription)
    .values({ endpoint, userId, p256dh, auth })
    // A browser that signs in as someone else keeps its endpoint: hand it over only if this member proves it with the same keys.
    .onConflictDoUpdate({
      target: pushSubscription.endpoint,
      set: { userId, p256dh, auth },
      setWhere: and(eq(pushSubscription.p256dh, p256dh), eq(pushSubscription.auth, auth)),
    });
}

export async function removePushSubscription(userId: string, endpoint: unknown) {
  if (typeof endpoint !== "string") return;
  await getDb()
    .delete(pushSubscription)
    .where(and(eq(pushSubscription.userId, userId), eq(pushSubscription.endpoint, endpoint)));
}

/* ---------- The reminder job ---------- */

/**
 * Reminds members whose streak is at risk: they have a streak, haven't been active today
 * (their own time zone), it is afternoon or evening for them, and they weren't reminded today.
 * Runs from Vercel Cron; safe to run more often (at most one reminder per member per day).
 */
export async function sendStreakReminders(now = new Date()) {
  if (!emailAvailable() && !pushAvailable()) return { checked: 0, sent: 0 };
  const db = getDb();
  const pushers = db.selectDistinct({ userId: pushSubscription.userId }).from(pushSubscription);
  const candidates = await db
    .select({
      userId: memberEngagement.userId,
      timeZone: memberEngagement.timeZone,
      email: memberEngagement.emailReminders,
      lastNudgeDay: memberEngagement.lastNudgeDay,
      address: user.email,
    })
    .from(memberEngagement)
    .innerJoin(user, eq(user.id, memberEngagement.userId))
    .where(
      and(
        isNotNull(memberEngagement.timeZone),
        or(eq(memberEngagement.emailReminders, "on"), inArray(memberEngagement.userId, pushers)),
      ),
    );

  let sent = 0;
  for (const c of candidates) {
    const tz = c.timeZone!;
    const today = dayKey(now, tz);
    const hour = hourIn(now, tz);
    if (c.lastNudgeDay === today || hour < NUDGE_FROM_HOUR || hour > NUDGE_TO_HOUR) continue;
    const times = (await db.select({ at: completion.completedAt }).from(completion).where(eq(completion.userId, c.userId))).map((r) => r.at);
    const { frozen, freezes } = await applyFreezes(c.userId, times, now);
    const streak = streakFrom(times.map((t) => t.toISOString()), now, frozen, tz);
    if (streak.current < 1 || streak.activeToday) continue;

    // Claim today's reminder first, so overlapping runs can't both send.
    const [claimed] = await db
      .update(memberEngagement)
      .set({ lastNudgeDay: today })
      .where(and(eq(memberEngagement.userId, c.userId), sql`${memberEngagement.lastNudgeDay} is distinct from ${today}`))
      .returning({ userId: memberEngagement.userId });
    if (!claimed) continue;

    const title = `Your ${streak.current}-day streak ends at midnight`;
    const body =
      freezes > 0
        ? `Today's 5-minute challenge keeps it alive (you have ${freezes} streak ${freezes === 1 ? "freeze" : "freezes"} in reserve).`
        : "Today's 5-minute challenge keeps it alive. You have no streak freezes left.";
    const url = `${siteUrl()}/daily`;
    try {
      if (pushAvailable()) sent += (await sendPush(c.userId, { title, body, url })) > 0 ? 1 : 0;
      if (c.email === "on" && emailAvailable()) {
        await sendEmail(c.address, title, [body], { label: "Take today's challenge", href: url }, `${siteUrl()}/reminders?unsubscribe=${makeToken("unsubscribe", c.userId)}`);
        sent++;
      }
    } catch (e) {
      console.error("[reminders] send failed", e);
    }
  }
  return { checked: candidates.length, sent };
}
