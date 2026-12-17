import { withBilling } from "@/lib/billing-api";
import { startSubscription } from "@/lib/billing-store";

/** Start Pro checkout: { plan: "monthly" | "yearly" }. Returns what the Razorpay widget needs. */
export async function POST(req: Request) {
  return withBilling(req, (userId, body) => startSubscription(userId, body.plan));
}
