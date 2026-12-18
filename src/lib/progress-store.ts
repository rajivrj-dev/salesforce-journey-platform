import "server-only";
import { isProActivity } from "@/lib/billing-rules";
import { hasPro } from "@/lib/billing-store";
import { getCatalogStrict } from "@/lib/catalog";
import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { awardLeagueXpSafely } from "@/lib/league-store";
import { SELF_REPORTED_SHARE } from "@/lib/engagement-rules";
import { earnedBadges, isKnownActivity, isServerAwarded, parseActivity, XP, rankFor, type BadgeTone } from "@/lib/gamification";

const { completion, user } = schema;

/** XP is recomputed from the activity kind so rule changes apply to everyone. */
const xpExpr = sql<number>`coalesce(sum(case ${completion.kind} ${sql.join(
  Object.entries(XP).map(([k, v]) => sql`when ${k} then ${v}`),
  sql` `,
)} else 0 end), 0)::int`;

export async function listCompletions(userId: string) {
  const rows = await getDb()
    .select({ id: completion.activityId, at: completion.completedAt })
    .from(completion)
    .where(eq(completion.userId, userId));
  const cat = await getCatalogStrict();
  const known = rows.filter((r) => isKnownActivity(r.id, cat));
  return {
    /** Every completion time, for the server-side streak and freezes. */
    dates: rows.map((r) => r.at),
    done: known.map((r) => r.id),
    /** When each completion happened (ISO), for the daily streak. */
    times: Object.fromEntries(known.map((r) => [r.id, r.at.toISOString()])),
  };
}

export async function addCompletions(userId: string, ids: string[]) {
  // Exam passes and lab submissions are only recorded by the server, never claimed from the browser.
  const cat = await getCatalogStrict();
  let valid = [...new Set(ids)].filter((id) => isKnownActivity(id, cat) && !isServerAwarded(id)).slice(0, 500);
  // Pro lessons count only for members who can open them.
  const pro = (id: string) => isProActivity(id, cat);
  if (valid.some(pro) && !(await hasPro(userId))) valid = valid.filter((id) => !pro(id));
  if (!valid.length) return;
  const added = await getDb()
    .insert(completion)
    .values(
      valid.map((id) => {
        const kind = parseActivity(id)!.kind;
        return { userId, activityId: id, kind, xp: XP[kind] };
      }),
    )
    .onConflictDoNothing()
    .returning({ id: completion.activityId, kind: completion.kind });
  // League XP for lessons marked done in the browser: once per lesson ever, under a daily cap.
  for (const a of added)
    await awardLeagueXpSafely(userId, a.id, Math.round((XP[a.kind as keyof typeof XP] ?? 0) * SELF_REPORTED_SHARE), { selfReported: true });
}

export async function removeCompletion(userId: string, id: string) {
  if (isServerAwarded(id)) return;
  await getDb()
    .delete(completion)
    .where(and(eq(completion.userId, userId), eq(completion.activityId, id)));
}

/** Where a learner stands: 1-based position among everyone with XP, and the total. */
export async function globalPosition(userId: string) {
  const db = getDb();
  const totals = db
    .select({ userId: completion.userId, xp: xpExpr.as("xp") })
    .from(completion)
    .groupBy(completion.userId)
    .as("totals");
  const [mine] = await db.select({ xp: totals.xp }).from(totals).where(eq(totals.userId, userId));
  const [{ ahead, learners }] = await db
    .select({
      ahead: sql<number>`count(*) filter (where ${totals.xp} > ${mine?.xp ?? 0})::int`,
      learners: sql<number>`count(*)::int`,
    })
    .from(totals);
  return { position: mine ? ahead + 1 : null, learners };
}

export type LeaderboardRow = {
  position: number;
  userId: string;
  name: string;
  image: string | null;
  xp: number;
  rank: string;
  badges: { id: string; name: string; icon: string; tone: BadgeTone }[];
};

export async function leaderboard(limit = 50): Promise<LeaderboardRow[]> {
  const db = getDb();
  const cat = await getCatalogStrict();
  const top = await db
    .select({ userId: completion.userId, name: user.name, image: user.image, xp: xpExpr })
    .from(completion)
    .innerJoin(user, eq(user.id, completion.userId))
    .groupBy(completion.userId, user.name, user.image)
    .orderBy(sql`4 desc`, sql`min(${completion.completedAt}) asc`)
    .limit(limit);
  if (!top.length) return [];

  const rows = await db
    .select({ userId: completion.userId, id: completion.activityId })
    .from(completion)
    .where(inArray(completion.userId, top.map((t) => t.userId)));
  const done = new Map<string, Set<string>>();
  for (const r of rows) {
    if (!done.has(r.userId)) done.set(r.userId, new Set());
    done.get(r.userId)!.add(r.id);
  }

  // Standard competition ranking: ties share a position (1, 2, 2, 4).
  let position = 0;
  return top.map((t, i) => {
    if (i === 0 || t.xp !== top[i - 1].xp) position = i + 1;
    return {
      position,
      userId: t.userId,
      name: t.name,
      image: t.image,
      xp: t.xp,
      rank: rankFor(t.xp, done.get(t.userId)).rank.name,
      badges: earnedBadges(done.get(t.userId) ?? new Set(), cat).map(({ id, name, icon, tone }) => ({ id, name, icon, tone })),
    };
  });
}
