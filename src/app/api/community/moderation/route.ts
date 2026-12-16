import { withMember } from "@/lib/community-api";
import { moderate } from "@/lib/community-store";

/** Admins: { targetType, targetId, action: "keep" | "remove" } on a flagged item. */
export async function POST(req: Request) {
  return withMember(req, (userId, b) => moderate(userId, b.targetType, b.targetId, b.action));
}
