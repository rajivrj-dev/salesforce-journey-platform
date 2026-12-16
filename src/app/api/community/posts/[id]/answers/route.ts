import { withMember } from "@/lib/community-api";
import { createAnswer } from "@/lib/community-store";

/** Answer a question or submit a challenge solution: { body }. */
export async function POST(req: Request, ctx: RouteContext<"/api/community/posts/[id]/answers">) {
  const { id } = await ctx.params;
  return withMember(req, async (userId, body) => ({ id: await createAnswer(userId, id, body) }));
}
