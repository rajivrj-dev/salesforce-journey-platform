import "server-only";
import { currentUserId } from "@/lib/auth";
import { BillingError } from "@/lib/billing-store";
import { RazorpayError } from "@/lib/razorpay";

/**
 * Runs a billing API handler for a signed-in member: 401 when signed out, same-origin JSON only,
 * and BillingError/RazorpayError refusals turned into JSON { message } with their status.
 */
export async function withBilling(req: Request, fn: (userId: string, body: Record<string, unknown>) => Promise<unknown>) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ message: "Sign in first." }, { status: 401 });
  // A cross-site form post can't set this content type without a CORS preflight.
  if (req.method !== "GET" && !req.headers.get("content-type")?.startsWith("application/json"))
    return Response.json({ message: "Send JSON." }, { status: 415 });
  const body = req.method === "GET" ? {} : ((await req.json().catch(() => ({}))) as Record<string, unknown>);
  try {
    return Response.json((await fn(userId, body && typeof body === "object" ? body : {})) ?? { ok: true });
  } catch (e) {
    if (e instanceof BillingError || e instanceof RazorpayError) return Response.json({ message: e.message }, { status: e.status });
    throw e;
  }
}
