/**
 * Calendar days as "YYYY-MM-DD" keys, in a given IANA time zone (or this machine's).
 * Arithmetic works on the keys themselves, so DST changes never skip or repeat a day. Client-safe.
 */

const formatters = new Map<string, Intl.DateTimeFormat>();

export function isTimeZone(tz: unknown): tz is string {
  if (typeof tz !== "string" || tz.length > 64 || !/^[A-Za-z0-9_+\-/]+$/.test(tz)) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** The calendar day of `d` in `timeZone` (default: this machine's zone). */
export function dayKey(d: Date, timeZone?: string): string {
  if (!timeZone) {
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
    formatters.set(timeZone, f);
  }
  return f.format(d);
}

/** The hour (0-23) of `d` in `timeZone`. */
export function hourIn(d: Date, timeZone: string): number {
  const h = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" }).format(d);
  return Number(h) % 24;
}

const toUtc = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};

/** The day `n` days after `key` (negative goes back). */
export function shiftDay(key: string, n: number): string {
  return new Date(toUtc(key) + n * 86_400_000).toISOString().slice(0, 10);
}

/** Whole days from `a` to `b`. */
export const daysBetween = (a: string, b: string) => Math.round((toUtc(b) - toUtc(a)) / 86_400_000);

export const isDayKey = (s: unknown): s is string =>
  typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toUtc(s)) && new Date(toUtc(s)).toISOString().startsWith(s);

/** The UTC day: daily challenges and league weeks run on UTC so everyone shares them. */
export const utcDay = (d = new Date()) => d.toISOString().slice(0, 10);

/** Monday (UTC) of the week holding `day`. League weeks run Monday 00:00 to Sunday 23:59 UTC. */
export function weekOf(day: string): string {
  const dow = new Date(toUtc(day)).getUTCDay(); // 0 = Sunday
  return shiftDay(day, -((dow + 6) % 7));
}

/** When the UTC day or week that holds `day` ends. */
export const dayEndsAt = (day: string) => new Date(toUtc(day) + 86_400_000);
export const weekEndsAt = (week: string) => new Date(toUtc(week) + 7 * 86_400_000);
