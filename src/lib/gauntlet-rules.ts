/**
 * Rules for the Gauntlet (elite multi-stage trials). Client-safe: no answers here.
 * Content: src/content/gauntlet. Server: src/lib/gauntlet-store.ts.
 */

/** Share of the trial's best possible score needed to clear it, with no critical call and no stage over time. */
export const GAUNTLET_PASS_PCT = 85;

/** Wait after a failed or ended attempt before trying the same trial again (an admin "Excuse" lifts it). */
export const GAUNTLET_COOLDOWN_DAYS = 7;

/** Index into ranks (src/lib/gamification.ts): 4 = Solution Architect, which needs 2,100 XP and the Level 3 exam. */
export const GAUNTLET_MIN_RANK = 4;

/** Seconds allowed after a stage clock hits zero, for the auto-submit to reach the server. */
export const STAGE_GRACE_SECONDS = 20;

/** League XP for clearing a trial (once ever per trial). */
export const GAUNTLET_LEAGUE_XP = 500;
