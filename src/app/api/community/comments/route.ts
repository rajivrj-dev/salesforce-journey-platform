import { withMember } from "@/lib/community-api";
import { addComment } from "@/lib/community-store";

/** { targetType: "post" | "answer", targetId, body }. */
export async function POST(req: Request) {
  return withMember(req, async (userId, b) => ({ id: await addComment(userId, b.targetType, b.targetId, b) }));
}
