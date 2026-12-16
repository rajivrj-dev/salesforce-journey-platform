import { currentUserId } from "@/lib/auth";
import { LabError, submitLab } from "@/lib/lab-store";

/**
 * Submit a diagnosis: { choice: number, reasoning?: string }. Returns { ok } only:
 * the page re-renders on the server with the reveal once the attempt is stored.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/labs/[slug]/submit">) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ message: "Sign in to submit." }, { status: 401 });
  // Same-origin JSON only: a cross-site form post can't set this content type without a CORS preflight.
  if (!req.headers.get("content-type")?.startsWith("application/json")) return Response.json({ message: "Send JSON." }, { status: 415 });
  const { slug } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { choice?: unknown; reasoning?: unknown };
  try {
    return Response.json(await submitLab(userId, slug, body ?? {}));
  } catch (e) {
    if (e instanceof LabError) return Response.json({ message: e.message }, { status: e.status });
    throw e;
  }
}
