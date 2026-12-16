import { leaveCohort } from "@/lib/collab-store";
import { withMember } from "@/lib/community-api";

/** Leave a cohort: { slug }. */
export async function POST(req: Request) {
  return withMember(req, (userId, body) => leaveCohort(userId, body.slug));
}
