import { withMember } from "@/lib/community-api";
import { setProposalStatus } from "@/lib/gig-store";

/** { status }: the gig owner shortlists, declines or hires; the applicant withdraws. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/proposals/[id]">) {
  const { id } = await ctx.params;
  return withMember(req, (userId, body) => setProposalStatus(userId, id, body.status));
}
