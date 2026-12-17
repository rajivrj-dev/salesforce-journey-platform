import { withMember } from "@/lib/community-api";
import { myProfile, saveProfile } from "@/lib/talent-store";

/** The signed-in member's own public profile, for the editor. */
export async function GET(req: Request) {
  return withMember(req, (userId) => myProfile(userId));
}

/** Save the signed-in member's public profile. Fields are cleaned by cleanProfile in talent-rules.ts. */
export async function PUT(req: Request) {
  return withMember(req, (userId, body) => saveProfile(userId, body));
}
