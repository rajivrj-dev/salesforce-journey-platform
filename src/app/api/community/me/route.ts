import { withMember } from "@/lib/community-api";
import { isAdmin } from "@/lib/admin";
import { communityStanding } from "@/lib/community-store";

/** The signed-in member's community points, position and counts. */
export async function GET(req: Request) {
  return withMember(req, async (userId) => ({ ...(await communityStanding(userId)), isAdmin: await isAdmin(userId) }));
}
