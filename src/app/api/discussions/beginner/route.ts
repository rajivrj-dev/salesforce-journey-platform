import { toggleBeginnerClear } from "@/lib/collab-store";
import { withMember } from "@/lib/community-api";

/** Mark a foundation-lab explanation "clear for beginners", or undo it: { answerId }. */
export async function POST(req: Request) {
  return withMember(req, (userId, body) => toggleBeginnerClear(userId, body.answerId));
}
