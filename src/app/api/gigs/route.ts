import { withMember } from "@/lib/community-api";
import { createGig } from "@/lib/gig-store";

/** Post a gig: { title, description, skills, size, budgetType, budgetMin, budgetMax, location }. */
export async function POST(req: Request) {
  return withMember(req, async (userId, body) => ({ id: await createGig(userId, body) }));
}
