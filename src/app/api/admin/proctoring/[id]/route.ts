import { withAdmin } from "@/lib/admin-api";
import { reviewExamSession } from "@/lib/exam-store";
import { reviewGauntletSession } from "@/lib/gauntlet-store";

/** An admin's decision on a flagged or terminated session: { decision: "cleared" | "voided" | "excused", note? }. */
export async function POST(req: Request, ctx: RouteContext<"/api/admin/proctoring/[id]">) {
  const id = decodeURIComponent((await ctx.params).id);
  const review = id.startsWith("gauntlet:") ? reviewGauntletSession : reviewExamSession;
  return withAdmin(req, (adminId, body) => review(adminId, id, body.decision, body.note));
}
