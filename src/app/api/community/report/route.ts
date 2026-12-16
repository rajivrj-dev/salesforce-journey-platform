import { withMember } from "@/lib/community-api";
import { reportItem } from "@/lib/community-store";

/** Flag a post, answer or comment: { targetType, targetId, reason }. */
export async function POST(req: Request) {
  return withMember(req, (userId, b) => reportItem(userId, b.targetType, b.targetId, b.reason));
}
