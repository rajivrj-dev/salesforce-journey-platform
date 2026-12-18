import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Minimal Razorpay client: the REST API over fetch plus signature checks.
 * Keys come from env vars Rajiv sets in Vercel:
 *   RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET  (Dashboard > Account & Settings > API keys)
 *   RAZORPAY_WEBHOOK_SECRET               (the secret typed when adding the webhook)
 * Until all three are set, billing is off: nothing is sold and every page stays open.
 */

const API = "https://api.razorpay.com/v1";

/** All three are needed: without the webhook secret, renewals would never be recorded and members would lose Pro. */
export const isBillingEnabled = () => Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && process.env.RAZORPAY_WEBHOOK_SECRET);

/** The public key id the checkout widget needs. Safe to send to the browser. */
export const publicKeyId = () => process.env.RAZORPAY_KEY_ID ?? "";

export class RazorpayError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function razorpay<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const { RAZORPAY_KEY_ID: id, RAZORPAY_KEY_SECRET: secret } = process.env;
  if (!id || !secret) throw new RazorpayError("Billing is not set up.", 503);
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      method,
      headers: {
        authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch (e) {
    console.error("[razorpay]", method, path, "unreachable", e);
    throw new RazorpayError("The payment service is unreachable right now. Please try again in a minute.", 503);
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: { description?: string } };
  if (!res.ok) {
    // Logged for us; members get a plain message (Razorpay's text can mention account details).
    console.error("[razorpay]", method, path, res.status, data?.error?.description);
    throw new RazorpayError("The payment service didn't respond as expected. Please try again.", 502);
  }
  return data;
}

function hmacMatches(payload: string, secret: string | undefined, signature: unknown): boolean {
  if (!secret || typeof signature !== "string" || !/^[a-f0-9]{64}$/.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(payload).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}

/**
 * Checkout's success callback for a subscription. The subscription id must be the one our server
 * created and stored, never the one the browser reports.
 */
export const subscriptionSignatureOk = (paymentId: string, subscriptionId: string, signature: unknown) =>
  hmacMatches(`${paymentId}|${subscriptionId}`, process.env.RAZORPAY_KEY_SECRET, signature);

/** Checkout's success callback for a one-off order (certificates). Order id from our own database. */
export const orderSignatureOk = (orderId: string, paymentId: string, signature: unknown) =>
  hmacMatches(`${orderId}|${paymentId}`, process.env.RAZORPAY_KEY_SECRET, signature);

/** Webhooks: HMAC of the raw request body with the webhook secret. */
export const webhookSignatureOk = (rawBody: string, signature: unknown) =>
  hmacMatches(rawBody, process.env.RAZORPAY_WEBHOOK_SECRET, signature);

/* The parts of Razorpay's entities we read. */

export type RzpSubscription = {
  id: string;
  plan_id: string;
  status: string;
  /** Unix seconds; null before the first charge. */
  current_end: number | null;
  /** Unix seconds when billing starts, when it was deferred. */
  start_at?: number | null;
  ended_at?: number | null;
  notes?: Record<string, string>;
};

export type RzpOrder = { id: string; amount: number; currency: string; status: string; receipt?: string };

export type RzpPayment = { id: string; order_id?: string | null; subscription_id?: string | null; status: string; amount: number };
