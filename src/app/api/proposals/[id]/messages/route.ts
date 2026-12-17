import { withMember } from "@/lib/community-api";
import { sendMessage } from "@/lib/gig-store";

/** Send a private message on a proposal: { body }. Only the gig owner and the applicant. */
export async function POST(req: Request, ctx: RouteContext<"/api/proposals/[id]/messages">) {
  const { id } = await ctx.params;
  return withMember(req, async (userId, body) => ({ id: await sendMessage(userId, id, body) }));
}
