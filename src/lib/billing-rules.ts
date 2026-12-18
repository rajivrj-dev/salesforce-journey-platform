/**
 * What's free, what's Pro, and what it costs. Client-safe: no keys, no database.
 * Change a price here; Razorpay plans for a new price are created automatically on first use.
 */
import { deepDives, labs, levels, modules } from "@/content/registry";
import { parseActivity } from "@/lib/gamification";

export type PlanId = "monthly" | "yearly";

export const PLANS: Record<PlanId, { label: string; period: "monthly" | "yearly"; rupees: number; note: string }> = {
  monthly: { label: "Monthly", period: "monthly", rupees: 499, note: "Billed every month. Cancel any time." },
  yearly: { label: "Yearly", period: "yearly", rupees: 3999, note: "Billed once a year. About 33% less than monthly." },
};

/** Levels anyone signed in can study, with their exams. Everything above needs Pro. */
export const FREE_LEVEL_MAX = 1;

/** Members who joined before Pro launched get Pro free for this long after launch. */
export const FOUNDING_GRACE_DAYS = 90;

/** Razorpay retries a failed renewal for a few days; access continues meanwhile. */
export const RENEWAL_GRACE_DAYS = 3;

/** Certificate price by level number: higher levels are harder to earn and worth more. */
export function certificatePrice(levelNumber: number): number {
  if (levelNumber <= 1) return 299;
  if (levelNumber === 2) return 499;
  if (levelNumber === 3) return 699;
  return 999;
}

export const inr = (rupees: number) => `₹${rupees.toLocaleString("en-IN")}`;

const levelNumber = new Map(levels.map((l) => [l.slug, l.number]));

/** True when a level (by slug) needs Pro. Unknown levels count as Pro, so new content is never free by accident. */
export const isProLevel = (levelSlug: string | undefined) => (levelNumber.get(levelSlug ?? "") ?? Infinity) > FREE_LEVEL_MAX;

const levelOfModule = new Map(modules.map((m) => [m.slug, m.level]));
const levelOfDive = new Map(deepDives.map((d) => [d.slug, d.level]));
const levelOfLab = new Map(labs.map((l) => [l.slug, l.level]));

/**
 * The page paths only Pro members may open. Index pages (/path, /labs, /war-rooms, /exams) stay open
 * so free members can see what Pro unlocks; the content pages behind them are gated.
 */
export function isProPath(pathname: string): boolean {
  const [, a, b, c] = pathname.split("/");
  if (a === "path" && b && c) return isProLevel(b);
  if (a === "deep-dive" && b) return levelOfDive.has(b) ? isProLevel(levelOfDive.get(b)) : false;
  if (a === "labs" && b) return levelOfLab.has(b) ? isProLevel(levelOfLab.get(b)) : false;
  if (a === "war-rooms" && b) return true;
  // The Gauntlet overview and Hall of Fame stay open as a teaser; running a trial is Pro.
  if (a === "gauntlet" && b === "attempt") return true;
  return false;
}

/** True when an activity id ("module:triggers", "exam:admin", ...) belongs to Pro content. */
export function isProActivity(id: string): boolean {
  const p = parseActivity(id);
  if (!p) return false;
  switch (p.kind) {
    case "module":
      return isProLevel(levelOfModule.get(p.slug));
    case "deep-dive":
      return isProLevel(levelOfDive.get(p.slug));
    case "lab":
      return isProLevel(levelOfLab.get(p.slug));
    case "exam":
      return isProLevel(p.slug);
    case "war-room":
    case "gauntlet":
      return true;
    default:
      return false;
  }
}

/** What the browser is told about the member's plan. */
export type PlanStatus = {
  /** False until Razorpay keys are set: then everything is open and nothing is sold. */
  billing: boolean;
  pro: boolean;
  source: "open" | "founding" | "subscription" | "admin" | null;
  /** When Pro access ends if nothing renews it (ISO), or null. */
  until: string | null;
  /** The member's Razorpay subscription, if they have one. */
  subscription: { plan: PlanId; status: string; cancelled: boolean } | null;
};
