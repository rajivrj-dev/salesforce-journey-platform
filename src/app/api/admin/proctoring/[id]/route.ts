import { withAdmin } from "@/lib/admin-api";
import { reviewExamSession } from "@/lib/exam-store";

/** An admin's decision on a flagged or terminated session: { decision: "cleared" | "voided" | "excused", note? }. */
export async function POST(req: Request, ctx: RouteContext<"/api/admin/proctoring/[id]">) {
  const { id } = await ctx.params;
  return withAdmin(req, (adminId, body) => reviewExamSession(adminId, decodeURIComponent(id), body.decision, body.note));
}
