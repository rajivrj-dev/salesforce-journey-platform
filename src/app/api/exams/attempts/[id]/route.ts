import { currentUserId } from "@/lib/auth";
import { ExamError, viewAttempt } from "@/lib/exam-store";

/** An attempt's questions (without answers) and, once submitted, its graded result. */
export async function GET(_req: Request, ctx: RouteContext<"/api/exams/attempts/[id]">) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ message: "Sign in to take exams." }, { status: 401 });
  const { id } = await ctx.params;
  try {
    return Response.json(await viewAttempt(userId, id));
  } catch (e) {
    if (e instanceof ExamError) return Response.json({ message: e.message }, { status: e.status });
    throw e;
  }
}
