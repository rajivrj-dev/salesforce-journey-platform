/** Daily learning streak from completion times, counted in the learner's own time zone. Client-safe. */
import { dayKey, shiftDay } from "@/lib/day";

export type Streak = {
  /** Consecutive days with at least one completion, ending today (or yesterday, if nothing yet today). Frozen days bridge the run without adding to it. */
  current: number;
  best: number;
  activeToday: boolean;
  /** The last 7 days, oldest first: true where the learner completed something. */
  week: boolean[];
  /** The last 7 days, oldest first: true where a streak freeze covered a missed day. */
  frozenWeek: boolean[];
};

/**
 * @param frozen Days ("YYYY-MM-DD") a streak freeze covered.
 * @param timeZone Count days in this zone (the server passes the learner's); default this machine's.
 */
export function streakFrom(times: readonly string[], now = new Date(), frozen: readonly string[] = [], timeZone?: string): Streak {
  const days = new Set<string>();
  for (const t of times) {
    const d = new Date(t);
    if (!Number.isNaN(d.getTime())) days.add(dayKey(d, timeZone));
  }
  const ice = new Set(frozen.filter((f) => !days.has(f)));
  const today = dayKey(now, timeZone);
  const back = (n: number) => shiftDay(today, -n);

  const activeToday = days.has(today);
  let current = 0;
  for (let i = activeToday ? 0 : 1; ; i++) {
    const k = back(i);
    if (days.has(k)) current++;
    else if (!ice.has(k)) break;
  }

  // Best run over the days we have (frozen days bridge gaps).
  const all = [...new Set([...days, ...ice])].sort();
  let best = 0;
  let run = 0;
  for (let i = 0; i < all.length; i++) {
    const linked = i > 0 && shiftDay(all[i - 1], 1) === all[i];
    if (!linked) run = 0;
    if (days.has(all[i])) run++;
    best = Math.max(best, run);
  }

  const week = Array.from({ length: 7 }, (_, i) => days.has(back(6 - i)));
  const frozenWeek = Array.from({ length: 7 }, (_, i) => ice.has(back(6 - i)));
  return { current, best: Math.max(best, current), activeToday, week, frozenWeek };
}
