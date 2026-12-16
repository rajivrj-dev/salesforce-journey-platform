import { withMember } from "@/lib/community-api";
import { deleteAnswer, updateAnswer } from "@/lib/community-store";

export async function PATCH(req: Request, ctx: RouteContext<"/api/community/answers/[id]">) {
  const { id } = await ctx.params;
  return withMember(req, (userId, body) => updateAnswer(userId, id, body));
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/community/answers/[id]">) {
  const { id } = await ctx.params;
  return withMember(req, (userId) => deleteAnswer(userId, id));
}
