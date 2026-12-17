import { currentUserId } from "@/lib/auth";
import { ExamError, submitAttempt } from "@/lib/exam-store";

/** Submit answers: { answers: (number | null)[] } in the order questions were shown. Graded on the server. */
export async function POST(req: Request, ctx: RouteContext<"/api/exams/attempts/[id]/submit">) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ message: "Sign in to take exams." }, { status: 401 });
  // A cross-site form can't send JSON without a CORS preflight.
  if (!req.headers.get("content-type")?.startsWith("application/json")) return Response.json({ message: "Send JSON." }, { status: 415 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { answers?: unknown };
  try {
    return Response.json(await submitAttempt(userId, id, body.answers));
  } catch (e) {
    if (e instanceof ExamError) return Response.json({ message: e.message }, { status: e.status });
    throw e;
  }
}
