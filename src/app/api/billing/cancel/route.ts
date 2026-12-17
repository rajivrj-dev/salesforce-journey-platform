import { withBilling } from "@/lib/billing-api";
import { cancelSubscription } from "@/lib/billing-store";

/** Stop renewing. Pro stays until the end of the paid period. */
export async function POST(req: Request) {
  return withBilling(req, (userId) => cancelSubscription(userId));
}
