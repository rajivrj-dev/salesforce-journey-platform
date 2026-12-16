import { requestReview } from "@/lib/collab-store";
import { withMember } from "@/lib/community-api";

/** Ask one of your cohorts to review your explanation: { answerId, cohort }. */
export async function POST(req: Request) {
  return withMember(req, (userId, body) => requestReview(userId, body.answerId, body.cohort));
}
