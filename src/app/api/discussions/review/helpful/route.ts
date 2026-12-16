import { toggleReviewHelpful } from "@/lib/collab-store";
import { withMember } from "@/lib/community-api";

/** The explanation's author marks a review helpful, or undoes it: { reviewId }. */
export async function POST(req: Request) {
  return withMember(req, (userId, body) => toggleReviewHelpful(userId, body.reviewId));
}
