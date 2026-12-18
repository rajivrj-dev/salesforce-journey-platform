import { withBilling } from "@/lib/billing-api";
import { certificateOptions } from "@/lib/certificate-store";
import { isBillingEnabled } from "@/lib/razorpay";

/** Every level certificate: price, whether the member holds it, and what's stopping a purchase. */
export async function GET(req: Request) {
  return withBilling(req, async (userId) => ({ billing: isBillingEnabled(), certificates: await certificateOptions(userId) }));
}
