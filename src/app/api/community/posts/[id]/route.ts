import { withMember } from "@/lib/community-api";
import { deletePost, updatePost } from "@/lib/community-store";

/** Edit a post ({ title, body, tags }), or (admins) open or close a challenge ({ status }). */
export async function PATCH(req: Request, ctx: RouteContext<"/api/community/posts/[id]">) {
  const { id } = await ctx.params;
  return withMember(req, (userId, body) => updatePost(userId, id, body));
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/community/posts/[id]">) {
  const { id } = await ctx.params;
  return withMember(req, (userId) => deletePost(userId, id));
}
