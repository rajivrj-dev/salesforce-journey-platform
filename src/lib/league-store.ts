import "server-only";
import { and, asc, desc, eq, lt, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { utcDay, weekEndsAt, weekOf } from "@/lib/day";
import {
  GROUP_SIZE,
  PROMOTE_MIN_XP,
  promoteCount,
  relegateCount,
  SELF_REPORTED_DAILY_CAP,
  tiers,
  type LeagueOutcome,
} from "@/lib/engagement-rules";

/**
 * Weekly leagues. Each week (Monday to Sunday, UTC) members are placed, with their first
 * league XP of the week, into a group of up to 30 in their tier. When the week is over the
 * top of each group moves up a tier and the bottom moves down.
 *
 * Weeks are finalized lazily (the first time anyone in the group needs the result), so no
 * scheduled job is required.
 */

const { leagueGroup, leagueMember, leagueXpEvent, user } = schema;

type Db = ReturnType<typeof getDb>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export const currentWeek = (now = new Date()) => weekOf(utcDay(now));

type Standing = { userId: string; xp: number; lastXpAt: Date };

const byStanding = (a: Standing, b: Standing) =>
  b.xp - a.xp || a.lastXpAt.getTime() - b.lastXpAt.getTime() || a.userId.localeCompare(b.userId);

/** Where each member of a finished group ends up. Rows must be sorted by standing. */
function outcomes(rows: Standing[], tier: number): LeagueOutcome[] {
  const n = rows.length;
  const up = promoteCount(n, tier);
  const down = relegateCount(n, tier);
  return rows.map((r, i) => {
    if (i < up && r.xp >= PROMOTE_MIN_XP) return "promoted";
    if (i >= Math.max(up, n - down)) return "relegated";
    return "stayed";
  });
}

/** Records final positions and outcomes for a past week's group. Safe to call repeatedly or concurrently. */
async function finalizeGroup(tx: Tx, groupId: number) {
  const [g] = await tx.select().from(leagueGroup).where(eq(leagueGroup.id, groupId)).for("update");
  if (!g || g.finalizedAt || g.week >= currentWeek()) return;
  const rows = (await tx.select().from(leagueMember).where(eq(leagueMember.groupId, groupId))).sort(byStanding);
  const result = outcomes(rows, g.tier);
  for (let i = 0; i < rows.length; i++) {
    await tx
      .update(leagueMember)
      .set({ finalPosition: i + 1, outcome: result[i] })
      .where(and(eq(leagueMember.userId, rows[i].userId), eq(leagueMember.week, g.week)));
  }
  await tx.update(leagueGroup).set({ finalizedAt: new Date() }).where(eq(leagueGroup.id, groupId));
}

const shift: Record<LeagueOutcome, number> = { promoted: 1, relegated: -1, stayed: 0 };
const clampTier = (t: number) => Math.max(0, Math.min(tiers.length - 1, t));

/** The member's most recent past week (finalized), or null. */
async function lastWeek(tx: Tx, userId: string, week: string) {
  const [prev] = await tx
    .select()
    .from(leagueMember)
    .where(and(eq(leagueMember.userId, userId), lt(leagueMember.week, week)))
    .orderBy(desc(leagueMember.week))
    .limit(1);
  if (!prev) return null;
  if (!prev.outcome) {
    await finalizeGroup(tx, prev.groupId);
    const [done] = await tx
      .select()
      .from(leagueMember)
      .where(and(eq(leagueMember.userId, userId), eq(leagueMember.week, prev.week)));
    return done ?? prev;
  }
  return prev;
}

/** The tier a member plays this week: last week's tier moved by its outcome; Bronze for newcomers. */
async function tierFor(tx: Tx, userId: string, week: string) {
  const prev = await lastWeek(tx, userId, week);
  if (!prev) return 0;
  return clampTier(prev.tier + shift[(prev.outcome as LeagueOutcome | null) ?? "stayed"]);
}

/** Puts the member in a group for `week` if they aren't in one yet. */
async function ensureMember(tx: Tx, userId: string, week: string) {
  const [have] = await tx
    .select({ groupId: leagueMember.groupId })
    .from(leagueMember)
    .where(and(eq(leagueMember.userId, userId), eq(leagueMember.week, week)));
  if (have) return;
  const tier = await tierFor(tx, userId, week);
  // One placement at a time per week and tier, so groups never pass GROUP_SIZE.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`league:${week}:${tier}`}))`);
  const [open] = await tx
    .select({ id: leagueGroup.id })
    .from(leagueGroup)
    .leftJoin(leagueMember, eq(leagueMember.groupId, leagueGroup.id))
    .where(and(eq(leagueGroup.week, week), eq(leagueGroup.tier, tier)))
    .groupBy(leagueGroup.id)
    .having(sql`count(${leagueMember.userId}) < ${GROUP_SIZE}`)
    .orderBy(asc(leagueGroup.id))
    .limit(1);
  const groupId = open?.id ?? (await tx.insert(leagueGroup).values({ week, tier }).returning({ id: leagueGroup.id }))[0].id;
  await tx.insert(leagueMember).values({ userId, week, groupId, tier, xp: 0 }).onConflictDoNothing();
}

/**
 * Adds league XP for one source (e.g. "daily:2026-12-17", "module:crm-basics"). Each source
 * counts once per member, ever. Self-reported sources (lessons marked done in the browser)
 * share a daily cap. Returns the XP actually added.
 */
export async function awardLeagueXp(userId: string, source: string, xp: number, opts: { selfReported?: boolean } = {}) {
  if (xp <= 0) return 0;
  const now = new Date();
  const day = utcDay(now);
  const week = weekOf(day);
  return getDb().transaction(async (tx) => {
    // One award at a time per member, so the self-reported cap holds under concurrent requests.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`league-xp:${userId}`}))`);
    let amount = xp;
    if (opts.selfReported) {
      const [{ used }] = await tx
        .select({ used: sql<number>`coalesce(sum(${leagueXpEvent.xp}), 0)::int` })
        .from(leagueXpEvent)
        .where(and(eq(leagueXpEvent.userId, userId), eq(leagueXpEvent.day, day), eq(leagueXpEvent.selfReported, true)));
      amount = Math.max(0, Math.min(xp, SELF_REPORTED_DAILY_CAP - used));
      // Over today's cap: record nothing, so redoing this lesson on another day can still count (once).
      if (amount === 0) return 0;
    }
    const inserted = await tx
      .insert(leagueXpEvent)
      .values({ userId, source, week, day, xp: amount, selfReported: Boolean(opts.selfReported) })
      .onConflictDoNothing()
      .returning({ source: leagueXpEvent.source });
    if (!inserted.length || amount === 0) return 0;
    await ensureMember(tx, userId, week);
    await tx
      .update(leagueMember)
      .set({ xp: sql`${leagueMember.xp} + ${amount}`, lastXpAt: now })
      .where(and(eq(leagueMember.userId, userId), eq(leagueMember.week, week)));
    return amount;
  });
}

/** Best-effort: league XP must never make the action that earned it fail. */
/**
 * Takes back an award (an exam pass voided after an integrity review): removes the event and
 * the XP from that week's league standing. The event is gone, so the same source can earn again.
 */
export async function revokeLeagueXp(tx: Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0], userId: string, source: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`league-xp:${userId}`}))`);
  const [gone] = await tx
    .delete(leagueXpEvent)
    .where(and(eq(leagueXpEvent.userId, userId), eq(leagueXpEvent.source, source)))
    .returning({ xp: leagueXpEvent.xp, week: leagueXpEvent.week });
  if (!gone) return;
  await tx
    .update(leagueMember)
    .set({ xp: sql`greatest(0, ${leagueMember.xp} - ${gone.xp})` })
    .where(and(eq(leagueMember.userId, userId), eq(leagueMember.week, gone.week)));
}

export async function awardLeagueXpSafely(...args: Parameters<typeof awardLeagueXp>) {
  try {
    return await awardLeagueXp(...args);
  } catch (e) {
    console.error("[league] award failed", e);
    return 0;
  }
}

export type LeagueRow = { position: number; userId: string; name: string; image: string | null; xp: number; me: boolean };

export type LeagueView = {
  week: string;
  endsAt: string;
  tier: number;
  joined: boolean;
  members: LeagueRow[];
  /** Positions 1..promote move up; positions after size - relegate move down (as things stand). */
  promote: number;
  relegate: number;
  promoteMinXp: number;
  lastWeek: { tier: number; position: number | null; size: number; outcome: LeagueOutcome | null } | null;
};

/** This week's league for a member: their group's live table, or their tier if they haven't earned XP yet. */
export async function leagueView(userId: string): Promise<LeagueView> {
  const week = currentWeek();
  return getDb().transaction(async (tx) => {
    const prev = await lastWeek(tx, userId, week);
    const [mine] = await tx
      .select()
      .from(leagueMember)
      .where(and(eq(leagueMember.userId, userId), eq(leagueMember.week, week)));
    const tier = mine?.tier ?? (prev ? clampTier(prev.tier + shift[(prev.outcome as LeagueOutcome | null) ?? "stayed"]) : 0);

    let members: LeagueRow[] = [];
    if (mine) {
      const rows = await tx
        .select({
          userId: leagueMember.userId,
          xp: leagueMember.xp,
          lastXpAt: leagueMember.lastXpAt,
          name: user.name,
          image: user.image,
        })
        .from(leagueMember)
        .innerJoin(user, eq(user.id, leagueMember.userId))
        .where(eq(leagueMember.groupId, mine.groupId));
      members = rows.sort(byStanding).map((r, i) => ({
        position: i + 1,
        userId: r.userId,
        name: r.name,
        image: r.image,
        xp: r.xp,
        me: r.userId === userId,
      }));
    }

    let lastWeekView: LeagueView["lastWeek"] = null;
    if (prev) {
      const [{ size }] = await tx
        .select({ size: sql<number>`count(*)::int` })
        .from(leagueMember)
        .where(eq(leagueMember.groupId, prev.groupId));
      lastWeekView = {
        tier: prev.tier,
        position: prev.finalPosition,
        size,
        outcome: (prev.outcome as LeagueOutcome | null) ?? null,
      };
    }

    return {
      week,
      endsAt: weekEndsAt(week).toISOString(),
      tier,
      joined: Boolean(mine),
      members,
      promote: promoteCount(members.length, tier),
      relegate: relegateCount(members.length, tier),
      promoteMinXp: PROMOTE_MIN_XP,
      lastWeek: lastWeekView,
    };
  });
}

/** Small summary for the home page card. */
export async function leagueSummary(userId: string) {
  const v = await leagueView(userId);
  const me = v.members.find((m) => m.me);
  return {
    tier: v.tier,
    joined: v.joined,
    position: me?.position ?? null,
    xp: me?.xp ?? 0,
    size: v.members.length,
    promote: v.promote,
    relegate: v.relegate,
    endsAt: v.endsAt,
    lastWeek: v.lastWeek,
  };
}
