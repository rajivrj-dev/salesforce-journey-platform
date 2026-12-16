import { withMember } from "@/lib/community-api";
import { castVote } from "@/lib/community-store";

/** { targetType: "post" | "answer", targetId, value: 1 | -1 | 0 }. Returns { value, score }. */
export async function POST(req: Request) {
  return withMember(req, (userId, b) => castVote(userId, b.targetType, b.targetId, b.value));
}
