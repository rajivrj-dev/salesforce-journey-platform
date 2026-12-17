import "server-only";
import { currentUserId } from "@/lib/auth";
import { GauntletError } from "@/lib/gauntlet-store";

/**
 * Runs a Gauntlet API handler for the signed-in member. POSTs must be JSON (a cross-site form
 * can't send it without a CORS preflight). GauntletError refusals become { message }.
 */
export async function gauntletHandler(req: Request, fn: (userId: string, body: Record<string, unknown>) => Promise<unknown>) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ message: "Sign in to enter the Gauntlet." }, { status: 401 });
  let body: Record<string, unknown> = {};
  if (req.method !== "GET") {
    if (!req.headers.get("content-type")?.startsWith("application/json")) return Response.json({ message: "Send JSON." }, { status: 415 });
    const parsed = await req.json().catch(() => ({}));
    body = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  }
  try {
    return Response.json(await fn(userId, body));
  } catch (e) {
    if (e instanceof GauntletError) return Response.json({ message: e.message }, { status: e.status });
    throw e;
  }
}
