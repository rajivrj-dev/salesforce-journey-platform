import { withMember } from "@/lib/community-api";
import { unlockDiscussion } from "@/lib/discussion-store";

/** Record a war room or decision pick, which opens its discussion: { ref, choice }. */
export async function POST(req: Request) {
  return withMember(req, (userId, body) => unlockDiscussion(userId, body.ref, body.choice));
}
