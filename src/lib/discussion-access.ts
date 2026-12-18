import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { isAdmin } from "@/lib/admin";
import { parseRef } from "@/lib/discussion-rules";
import { getCatalog } from "@/lib/catalog";

const { labAttempt, discussionUnlock } = schema;

type Db = Pick<ReturnType<typeof getDb>, "select">;

/**
 * Whether a member may read and take part in a discussion: only after submitting their own
 * attempt (a lab attempt, or a war room or decision pick). Admins always, to moderate.
 */
export async function canJoinDiscussion(userId: string | null, ref: string | null, db: Db = getDb()) {
  if (!userId || !ref) return false;
  const target = parseRef(ref, await getCatalog());
  if (!target) return false;
  if (await isAdmin(userId)) return true;
  const rows =
    target.kind === "lab"
      ? await db
          .select({ u: labAttempt.userId })
          .from(labAttempt)
          .where(and(eq(labAttempt.userId, userId), eq(labAttempt.labSlug, target.slug)))
      : await db
          .select({ u: discussionUnlock.userId })
          .from(discussionUnlock)
          .where(and(eq(discussionUnlock.userId, userId), eq(discussionUnlock.ref, ref)));
  return rows.length > 0;
}
