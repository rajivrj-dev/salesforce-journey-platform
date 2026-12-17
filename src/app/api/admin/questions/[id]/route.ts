import { withAdmin } from "@/lib/admin-api";
import { setStatus, updateQuestion, validateQuestion } from "@/lib/question-store";
import type { QuestionStatus } from "@/lib/question-banks";

/**
 * Admin: edit a question ({ question: {...} }) and/or change its status ({ status: "published" | "draft" | "retired" }).
 * Questions are never deleted, since exam attempts keep their ids.
 */
export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/questions/[id]">) {
  const { id } = await ctx.params;
  return withAdmin(req, async (_userId, body) => {
    if (body.question && typeof body.question === "object") await updateQuestion(id, validateQuestion(body.question as Record<string, unknown>));
    if (typeof body.status === "string") await setStatus(id, body.status as QuestionStatus);
    return { ok: true };
  });
}
