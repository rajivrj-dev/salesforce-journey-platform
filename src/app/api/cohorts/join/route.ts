import { joinCohort } from "@/lib/collab-store";
import { withMember } from "@/lib/community-api";

/** Join an official cohort: { slug }. Up to two at a time. */
export async function POST(req: Request) {
  return withMember(req, (userId, body) => joinCohort(userId, body.slug));
}
