/**
 * Rules for the daily challenge, streak freezes and weekly leagues. Client-safe.
 */

/* ---------- Daily challenge ---------- */

/** Questions in each day's challenge, all from published practice banks (never exam-only questions). */
export const DAILY_QUESTIONS = 5;
/** Suggested time; the timer is a nudge, not a cut-off. */
export const DAILY_MINUTES = 5;

/* ---------- Streak freezes ---------- */

/** Freezes a learner can hold at once. New members start with one. */
export const MAX_FREEZES = 2;
export const START_FREEZES = 1;
/** Every Nth daily challenge completed earns a freeze (up to MAX_FREEZES). */
export const FREEZE_EVERY_DAILIES = 5;

/* ---------- Weekly leagues ---------- */

/** Tier colours are always shown with the tier's name, never alone (Silver is a deliberate grey). */
export type Tier = { name: string; color: string };

/** Lowest to highest. Everyone starts in the first. */
export const tiers: Tier[] = [
  { name: "Bronze", color: "#b4743f" },
  { name: "Silver", color: "#7d8b9c" },
  { name: "Gold", color: "#c99512" },
  { name: "Platinum", color: "#1f9a8a" },
  { name: "Diamond", color: "#3d6fe6" },
  { name: "Champion", color: "#b53a8c" },
];

export const GROUP_SIZE = 30;

/** League XP needed to be promoted at all, so a quiet week in a small group doesn't promote anyone. */
export const PROMOTE_MIN_XP = 100;

/** How many of a finished group move up: a fifth of it, between 1 and 7. Nobody above the top tier. */
export function promoteCount(n: number, tier: number) {
  if (tier >= tiers.length - 1 || n < 1) return 0;
  return Math.min(7, Math.max(1, Math.ceil(n / 5)));
}

/** How many of a finished group move down: none in groups under 10 or in the lowest tier, else a sixth, up to 5. */
export function relegateCount(n: number, tier: number) {
  if (tier <= 0 || n < 10) return 0;
  return Math.min(5, Math.floor(n / 6));
}

/**
 * League XP. Server-checked work (daily challenge, labs, exams) counts in full and has no cap.
 * Lessons marked done in the browser count at half their XP, once per activity ever (undo and redo
 * earns nothing) and at most SELF_REPORTED_DAILY_CAP a day, so they can't be farmed.
 */
export const LEAGUE_XP = {
  dailyBase: 20,
  dailyPerCorrect: 10,
  lab: 100,
  exam: 400,
} as const;

export const SELF_REPORTED_SHARE = 0.5;
export const SELF_REPORTED_DAILY_CAP = 150;

export type LeagueOutcome = "promoted" | "relegated" | "stayed";

/* ---------- Reminders ---------- */

/**
 * A reminder goes out at most once a day, only between these local hours, when a streak is at risk.
 * vercel.json runs the job daily at 13:30 UTC (7 PM in India), the most Vercel's free plan allows;
 * that lands inside this window from about UTC-6 to UTC+9. On a paid plan, run it hourly
 * ("0 * * * *") and narrow the window to the evening: the per-day claim already stops repeats.
 */
export const NUDGE_FROM_HOUR = 7;
export const NUDGE_TO_HOUR = 22;
