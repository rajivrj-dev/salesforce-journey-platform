import { addReview } from "@/lib/collab-store";
import { withMember } from "@/lib/community-api";

/** Peer review on a discussion explanation: { answerId, strengths, risk, suggestion }. */
export async function POST(req: Request) {
  return withMember(req, (userId, body) => addReview(userId, body.answerId, body));
}
