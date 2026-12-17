import { currentUserId } from "@/lib/auth";
import { beginProctored, ExamError } from "@/lib/exam-store";

/**
 * Starts or resumes the proctored session: { detail } describes the browser (screen, full screen).
 * Returns the attempt with its questions. Resuming counts as a strike.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/exams/attempts/[id]/begin">) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ message: "Sign in to take exams." }, { status: 401 });
  if (!req.headers.get("content-type")?.startsWith("application/json")) return Response.json({ message: "Send JSON." }, { status: 415 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { detail?: unknown };
  try {
    return Response.json(await beginProctored(userId, id, body.detail));
  } catch (e) {
    if (e instanceof ExamError) return Response.json({ message: e.message }, { status: e.status });
    throw e;
  }
}
