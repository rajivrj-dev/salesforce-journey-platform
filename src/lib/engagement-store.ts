import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { dayKey, daysBetween, isTimeZone, shiftDay } from "@/lib/day";
import { START_FREEZES } from "@/lib/engagement-rules";

/**
 * Per-member engagement state: time zone (for streak days and reminder times) and streak freezes.
 * A freeze is spent automatically, the next time we look, on missed days between the member's
 * last active day and today, when they hold enough freezes to cover the whole gap.
 */

const { memberEngagement, streakFreeze, completion } = schema;

export async function engagementRow(userId: string) {
  const db = getDb();
  await db.insert(memberEngagement).values({ userId, freezes: START_FREEZES }).onConflictDoNothing();
  const [row] = await db.select().from(memberEngagement).where(eq(memberEngagement.userId, userId));
  return row;
}

/** Saves the browser's IANA time zone when it is valid and has changed. */
export async function saveTimeZone(userId: string, tz: string | null | undefined) {
  if (!isTimeZone(tz)) return;
  const db = getDb();
  await db
    .insert(memberEngagement)
    .values({ userId, timeZone: tz, freezes: START_FREEZES })
    .onConflictDoUpdate({
      target: memberEngagement.userId,
      set: { timeZone: tz, updatedAt: new Date() },
      setWhere: sql`${memberEngagement.timeZone} is distinct from ${tz}`,
    });
}

/**
 * Spends freezes on missed days, if they can bridge the whole gap back to the last active
 * (or frozen) day. Returns the member's frozen days and remaining freezes.
 */
export async function applyFreezes(userId: string, activeTimes?: Date[], now = new Date()) {
  const db = getDb();
  const row = await engagementRow(userId);
  const tz = row.timeZone ?? "UTC";
  const times =
    activeTimes ??
    (await db.select({ at: completion.completedAt }).from(completion).where(eq(completion.userId, userId))).map((r) => r.at);
  const frozenRows = await db.select({ day: streakFreeze.day }).from(streakFreeze).where(eq(streakFreeze.userId, userId));
  const frozen = frozenRows.map((r) => r.day);

  const today = dayKey(now, tz);
  const covered = new Set([...times.map((t) => dayKey(t, tz)), ...frozen]);
  const before = [...covered].filter((d) => d < today).sort();
  const last = before.at(-1);
  if (last && row.freezes > 0) {
    const missed = daysBetween(last, today) - 1;
    if (missed > 0 && missed <= row.freezes) {
      const days = Array.from({ length: missed }, (_, i) => shiftDay(last, i + 1));
      const spent = await db.transaction(async (tx) => {
        // Only spend if the count still covers it (another request may have spent them first).
        const [ok] = await tx
          .update(memberEngagement)
          .set({ freezes: sql`${memberEngagement.freezes} - ${missed}`, updatedAt: new Date() })
          .where(and(eq(memberEngagement.userId, userId), sql`${memberEngagement.freezes} >= ${missed}`))
          .returning({ freezes: memberEngagement.freezes });
        if (!ok) return null;
        await tx
          .insert(streakFreeze)
          .values(days.map((day) => ({ userId, day })))
          .onConflictDoNothing();
        return ok.freezes;
      });
      if (spent !== null) return { frozen: [...frozen, ...days], freezes: spent, timeZone: row.timeZone };
    }
  }
  return { frozen, freezes: row.freezes, timeZone: row.timeZone };
}
