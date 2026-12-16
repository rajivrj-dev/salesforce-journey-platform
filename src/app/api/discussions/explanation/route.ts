import { withMember } from "@/lib/community-api";
import { saveExplanation } from "@/lib/discussion-store";

/** Write or update your explanation: { ref, rootCause, ruledOut: { option, why }, trap, trapNote }. */
export async function POST(req: Request) {
  return withMember(req, (userId, body) => saveExplanation(userId, body.ref, body));
}
