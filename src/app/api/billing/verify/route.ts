import { withBilling } from "@/lib/billing-api";
import { confirmSubscription } from "@/lib/billing-store";

/** Checkout success: { razorpay_payment_id, razorpay_subscription_id, razorpay_signature }. Returns the new plan status. */
export async function POST(req: Request) {
  return withBilling(req, (userId, body) => confirmSubscription(userId, body));
}
