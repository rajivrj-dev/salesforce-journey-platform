import "server-only";
import { currentUserId } from "@/lib/auth";
import { isDbConfigured } from "@/db";
import { DailyError } from "@/lib/daily-store";
import { ReminderError } from "@/lib/reminders";

/**
 * Runs a daily-challenge, league or reminder handler for a signed-in learner: 401 when signed out,
 * same-origin JSON only for writes, and DailyError/ReminderError refusals as { message } with their status.
 */
export async function withLearner(req: Request, fn: (userId: string, body: Record<string, unknown>) => Promise<unknown>) {
  if (!isDbConfigured()) return Response.json({ message: "Sign-in isn't switched on." }, { status: 404 });
  const userId = await currentUserId();
  if (!userId) return Response.json({ message: "Sign in first." }, { status: 401 });
  return run(req, () => fn(userId, {}), async () => fn(userId, await jsonBody(req)));
}

/** For signed links (no session needed). */
export async function withoutSession(req: Request, fn: (body: Record<string, unknown>) => Promise<unknown>) {
  if (!isDbConfigured()) return Response.json({ message: "Not available." }, { status: 404 });
  return run(req, () => fn({}), async () => fn(await jsonBody(req)));
}

async function jsonBody(req: Request): Promise<Record<string, unknown>> {
  const body = await req.json().catch(() => ({}));
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
}

async function run(req: Request, onGet: () => Promise<unknown>, onWrite: () => Promise<unknown>) {
  // Same-origin JSON only: a cross-site form post can't set this content type without a CORS preflight.
  if (req.method !== "GET" && !req.headers.get("content-type")?.startsWith("application/json"))
    return Response.json({ message: "Send JSON." }, { status: 415 });
  try {
    const out = req.method === "GET" ? await onGet() : await onWrite();
    return Response.json(out ?? { ok: true }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof DailyError || e instanceof ReminderError) return Response.json({ message: e.message }, { status: e.status });
    throw e;
  }
}
