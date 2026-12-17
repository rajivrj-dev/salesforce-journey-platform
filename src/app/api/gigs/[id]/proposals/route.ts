import { withMember } from "@/lib/community-api";
import { submitProposal } from "@/lib/gig-store";

/** Apply to a gig: { note, price, timeline }. */
export async function POST(req: Request, ctx: RouteContext<"/api/gigs/[id]/proposals">) {
  const { id } = await ctx.params;
  return withMember(req, async (userId, body) => ({ id: await submitProposal(userId, id, body) }));
}
