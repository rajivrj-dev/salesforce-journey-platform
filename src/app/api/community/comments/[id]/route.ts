import { withMember } from "@/lib/community-api";
import { deleteComment } from "@/lib/community-store";

export async function DELETE(req: Request, ctx: RouteContext<"/api/community/comments/[id]">) {
  const { id } = await ctx.params;
  return withMember(req, (userId) => deleteComment(userId, id));
}
