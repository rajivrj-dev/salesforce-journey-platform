import { withMember } from "@/lib/community-api";
import { reportGig } from "@/lib/gig-store";

/** Flag a gig as a scam or spam: { reason }. Three flags hide it for admin review. */
export async function POST(req: Request, ctx: RouteContext<"/api/gigs/[id]/report">) {
  const { id } = await ctx.params;
  return withMember(req, (userId, body) => reportGig(userId, id, body.reason));
}
