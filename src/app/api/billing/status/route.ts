import { connection } from "next/server";
import { currentUserId } from "@/lib/auth";
import { planStatus } from "@/lib/billing-store";
import { isBillingEnabled } from "@/lib/razorpay";

/** The visitor's plan: Pro or not, why, and until when. Signed-out visitors only learn whether billing is on. */
export async function GET() {
  await connection();
  const userId = await currentUserId();
  if (!userId) return Response.json({ signedIn: false, billing: isBillingEnabled(), pro: false, source: null, until: null, subscription: null });
  return Response.json({ signedIn: true, ...(await planStatus(userId)) });
}
