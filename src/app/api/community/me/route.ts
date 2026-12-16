import { withMember } from "@/lib/community-api";
import { isAdmin } from "@/lib/admin";
import { collabStanding } from "@/lib/collab-store";
import { communityStanding } from "@/lib/community-store";

/** The signed-in member's community points, position and counts, and Collaboration points by category. */
export async function GET(req: Request) {
  return withMember(req, async (userId) => ({
    ...(await communityStanding(userId)),
    collab: await collabStanding(userId),
    isAdmin: await isAdmin(userId),
  }));
}
