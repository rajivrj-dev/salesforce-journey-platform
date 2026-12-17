/** Daily learning streak from completion times, counted in the learner's own time zone. Client-safe. */

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export type Streak = {
  /** Consecutive days with at least one completion, ending today (or yesterday, if nothing yet today). */
  current: number;
  best: number;
  activeToday: boolean;
  /** The last 7 days, oldest first: true where the learner completed something. */
  week: boolean[];
};

export function streakFrom(times: readonly string[], now = new Date()): Streak {
  const days = new Set<string>();
  for (const t of times) {
    const d = new Date(t);
    if (!Number.isNaN(d.getTime())) days.add(dayKey(d));
  }
  const back = (n: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() - n);
    return dayKey(d);
  };

  const activeToday = days.has(back(0));
  let current = 0;
  for (let i = activeToday ? 0 : 1; days.has(back(i)); i++) current++;

  // Best run over the dates we have.
  const sorted = [...times]
    .map((t) => new Date(t))
    .filter((d) => !Number.isNaN(d.getTime()))
    .map((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime());
  const uniq = [...new Set(sorted)].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  for (let i = 0; i < uniq.length; i++) {
    // Rounded: days across a DST change are 23 or 25 hours long.
    run = i > 0 && Math.round((uniq[i] - uniq[i - 1]) / 86_400_000) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }

  const week = Array.from({ length: 7 }, (_, i) => days.has(back(6 - i)));
  return { current, best: Math.max(best, current), activeToday, week };
}
