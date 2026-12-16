import "server-only";
import { currentUserId } from "@/lib/auth";
import { CommunityError } from "@/lib/community-store";

/**
 * Runs a community API handler for a signed-in member: answers 401 when signed out,
 * turns CommunityError refusals into JSON { message } with their status, and reads the JSON body.
 */
export async function withMember(req: Request, fn: (userId: string, body: Record<string, unknown>) => Promise<unknown>) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ message: "Sign in to take part in the community." }, { status: 401 });
  // Same-origin JSON only: a cross-site form post can't set this content type without a CORS preflight.
  if (req.method !== "GET" && !req.headers.get("content-type")?.startsWith("application/json"))
    return Response.json({ message: "Send JSON." }, { status: 415 });
  const body = req.method === "GET" ? {} : ((await req.json().catch(() => ({}))) as Record<string, unknown>);
  try {
    return Response.json((await fn(userId, body && typeof body === "object" ? body : {})) ?? { ok: true });
  } catch (e) {
    if (e instanceof CommunityError) return Response.json({ message: e.message }, { status: e.status });
    throw e;
  }
}
