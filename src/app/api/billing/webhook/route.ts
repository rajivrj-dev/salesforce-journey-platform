import { applySubscription, claimEvent, releaseEvent } from "@/lib/billing-store";
import { issueForOrder } from "@/lib/certificate-store";
import { webhookSignatureOk, type RzpOrder, type RzpPayment, type RzpSubscription } from "@/lib/razorpay";

type Payload = {
  event?: string;
  payload?: {
    subscription?: { entity?: RzpSubscription };
    order?: { entity?: RzpOrder };
    payment?: { entity?: RzpPayment };
  };
};

/**
 * Razorpay webhooks (Dashboard > Webhooks, URL https://<site>/api/billing/webhook). Subscribe to:
 * subscription.activated, subscription.charged, subscription.pending, subscription.halted,
 * subscription.cancelled, subscription.completed, and order.paid.
 * Only signed bodies are read; each event id is handled once.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!webhookSignatureOk(raw, req.headers.get("x-razorpay-signature"))) return new Response("bad signature", { status: 400 });
  let body: Payload;
  try {
    body = JSON.parse(raw) as Payload;
  } catch {
    return new Response("bad json", { status: 400 });
  }
  const event = body.event ?? "";
  const eventId = req.headers.get("x-razorpay-event-id");
  if (eventId && !(await claimEvent(eventId, event))) return Response.json({ ok: true, duplicate: true });

  try {
    const sub = body.payload?.subscription?.entity;
    if (event.startsWith("subscription.") && sub?.id) await applySubscription(sub);

    const order = body.payload?.order?.entity;
    const payment = body.payload?.payment?.entity;
    if (event === "order.paid" && order?.id && payment?.id && order.status === "paid") await issueForOrder(order.id, payment.id, order.amount);
  } catch (e) {
    // Let Razorpay retry later.
    if (eventId) await releaseEvent(eventId);
    throw e;
  }
  return Response.json({ ok: true });
}
