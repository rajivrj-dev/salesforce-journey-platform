import { withMember } from "@/lib/community-api";
import { deleteGig, updateGig } from "@/lib/gig-store";

/** Edit a gig, or open or close it with { status }. Owner or admin. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/gigs/[id]">) {
  const { id } = await ctx.params;
  return withMember(req, (userId, body) => updateGig(userId, id, body));
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/gigs/[id]">) {
  const { id } = await ctx.params;
  return withMember(req, (userId) => deleteGig(userId, id));
}
