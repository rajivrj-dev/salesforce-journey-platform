/**
 * Gig board rules: sizes, budgets, limits and proposal status changes. Client-safe.
 * Phase 3a: the site matches people; payment is agreed and made between the two sides.
 */
import { cleanTags, findSecret } from "@/lib/community-rules";

export type GigSize = "small" | "medium" | "large";
export type BudgetType = "fixed" | "hourly";
export type ProposalStatus = "sent" | "shortlisted" | "declined" | "hired" | "withdrawn";

export const gigSizes: { id: GigSize; label: string; guide: string }[] = [
  { id: "small", label: "Small", guide: "Up to about 10 hours: a fix, a flow, a report" },
  { id: "medium", label: "Medium", guide: "Up to about 80 hours: a feature, an integration" },
  { id: "large", label: "Large", guide: "More than 80 hours: a project or an ongoing role" },
];

export const sizeLabel = (s: GigSize) => gigSizes.find((g) => g.id === s)?.label ?? s;

export const proposalStatusLabel: Record<ProposalStatus, string> = {
  sent: "Sent",
  shortlisted: "Shortlisted",
  declined: "Declined",
  hired: "Hired",
  withdrawn: "Withdrawn",
};

/** Status changes the gig owner may make. */
export const ownerMoves: Record<ProposalStatus, ProposalStatus[]> = {
  sent: ["shortlisted", "declined", "hired"],
  shortlisted: ["hired", "declined", "sent"],
  declined: ["shortlisted"],
  hired: ["shortlisted"],
  withdrawn: [],
};

/** Free plan limits until business subscriptions switch on. */
export const GIG_LIMITS = {
  openGigs: 3,
  gigsPerDay: 5,
  proposalsPerDay: 15,
  messagesPerDay: 120,
  title: { min: 10, max: 120 },
  description: { min: 50, max: 8000 },
  note: { min: 50, max: 3000 },
  message: { min: 1, max: 2000 },
  skills: 8,
  budgetMax: 50_00_000,
  location: 60,
  timeline: 80,
} as const;

export const GIG_PAGE_SIZE = 20;

export const safetyNote =
  "Never pay to apply or share passwords and org access before a written agreement. Agree scope, price and payment dates in writing, and flag anything suspicious.";

export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export const priceText = (price: number, hourly: boolean) => `${inr(price)}${hourly ? " / hour" : ""}`;

export const budgetText = (min: number, max: number, type: BudgetType) =>
  `${min === max ? inr(min) : `${inr(min)} to ${inr(max)}`}${type === "hourly" ? " an hour" : " fixed"}`;

const whole = (v: unknown) => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isInteger(n) && n > 0 && n <= GIG_LIMITS.budgetMax ? n : null;
};

const len = (s: string, { min, max }: { min: number; max: number }) => s.length >= min && s.length <= max;

export type GigInput = {
  title: string;
  description: string;
  skills: string[];
  size: GigSize;
  budgetType: BudgetType;
  budgetMin: number;
  budgetMax: number;
  location: string;
};

export function cleanGig(input: Record<string, unknown>): { ok: true; value: GigInput } | { ok: false; message: string } {
  const title = typeof input.title === "string" ? input.title.trim().replace(/\s+/g, " ") : "";
  const description = typeof input.description === "string" ? input.description.trim() : "";
  if (!len(title, GIG_LIMITS.title)) return { ok: false, message: `Titles need ${GIG_LIMITS.title.min} to ${GIG_LIMITS.title.max} characters.` };
  if (!len(description, GIG_LIMITS.description))
    return { ok: false, message: `Describe the work in at least ${GIG_LIMITS.description.min} characters: scope, deliverables, deadline.` };
  const secret = findSecret(`${title}\n${description}`);
  if (secret) return { ok: false, message: `This looks like it contains ${secret}. Remove it: every member can read gigs.` };
  const size = gigSizes.find((g) => g.id === input.size)?.id;
  if (!size) return { ok: false, message: "Pick a size." };
  const budgetType: BudgetType = input.budgetType === "hourly" ? "hourly" : "fixed";
  const min = whole(input.budgetMin);
  const blankMax = input.budgetMax === undefined || input.budgetMax === null || input.budgetMax === "" || input.budgetMax === 0;
  const max = blankMax ? min : whole(input.budgetMax);
  if (!min || !max || max < min)
    return { ok: false, message: `Enter a budget in rupees up to ${inr(GIG_LIMITS.budgetMax)} (the maximum can't be below the minimum).` };
  const skills = [...new Set((Array.isArray(input.skills) ? input.skills : []).flatMap((s) => cleanTags([s])))].slice(0, GIG_LIMITS.skills);
  const location = typeof input.location === "string" && input.location.trim() ? input.location.trim().slice(0, GIG_LIMITS.location) : "Remote";
  return { ok: true, value: { title, description, skills, size, budgetType, budgetMin: min, budgetMax: max, location } };
}

export function cleanProposal(input: Record<string, unknown>): { ok: true; value: { note: string; price: number; timeline: string } } | { ok: false; message: string } {
  const note = typeof input.note === "string" ? input.note.trim() : "";
  if (!len(note, GIG_LIMITS.note)) return { ok: false, message: `Write at least ${GIG_LIMITS.note.min} characters on how you'd do the work.` };
  const secret = findSecret(note);
  if (secret) return { ok: false, message: `This looks like it contains ${secret}. Remove it before sending.` };
  const price = whole(input.price);
  if (!price) return { ok: false, message: "Enter your price in rupees." };
  const timeline = typeof input.timeline === "string" ? input.timeline.trim().replace(/\s+/g, " ").slice(0, GIG_LIMITS.timeline) : "";
  return { ok: true, value: { note, price, timeline } };
}
