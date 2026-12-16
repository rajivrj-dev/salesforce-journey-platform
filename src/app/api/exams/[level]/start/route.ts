import { currentUserId } from "@/lib/auth";
import { ExamError, startAttempt } from "@/lib/exam-store";

/** Start (or resume) a timed attempt at a level exam. Returns { id }. */
export async function POST(_req: Request, ctx: RouteContext<"/api/exams/[level]/start">) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ message: "Sign in to take exams." }, { status: 401 });
  const { level } = await ctx.params;
  try {
    return Response.json({ id: await startAttempt(userId, level) });
  } catch (e) {
    if (e instanceof ExamError) return Response.json({ message: e.message }, { status: e.status });
    throw e;
  }
}
