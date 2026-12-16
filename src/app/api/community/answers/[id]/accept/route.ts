import { withMember } from "@/lib/community-api";
import { acceptAnswer } from "@/lib/community-store";

/** Toggle: the asker accepts an answer, or an admin approves a challenge solution. */
export async function POST(req: Request, ctx: RouteContext<"/api/community/answers/[id]/accept">) {
  const { id } = await ctx.params;
  return withMember(req, (userId) => acceptAnswer(userId, id));
}
