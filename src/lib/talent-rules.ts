/**
 * Member profile rules: certifications, work types, limits and input cleaning. Client-safe.
 * Certifications are self-reported; exam passes and points come from the site and are verified.
 */
import { cleanTags, findSecret } from "@/lib/community-rules";

export const certifications = [
  { id: "associate", name: "Salesforce Associate" },
  { id: "admin", name: "Platform Administrator" },
  { id: "advanced-admin", name: "Platform Administrator II (Advanced)" },
  { id: "app-builder", name: "Platform App Builder" },
  { id: "pd1", name: "Platform Developer I" },
  { id: "pd2", name: "Platform Developer II" },
  { id: "js-dev", name: "JavaScript Developer I" },
  { id: "sales-cloud", name: "Sales Cloud Consultant" },
  { id: "service-cloud", name: "Service Cloud Consultant" },
  { id: "experience-cloud", name: "Experience Cloud Consultant" },
  { id: "data-cloud", name: "Data Cloud Consultant" },
  { id: "agentforce", name: "Agentforce Specialist" },
  { id: "cpq", name: "CPQ Specialist" },
  { id: "marketing-email", name: "Marketing Cloud Email Specialist" },
  { id: "integration-architect", name: "Integration Architect" },
  { id: "data-architect", name: "Data Architect" },
  { id: "sharing-architect", name: "Sharing and Visibility Architect" },
  { id: "iam-architect", name: "Identity and Access Management Architect" },
  { id: "dev-lifecycle-architect", name: "Development Lifecycle and Deployment Architect" },
  { id: "cta", name: "Certified Technical Architect" },
] as const;

export const certName = (id: string) => certifications.find((c) => c.id === id)?.name ?? id;

export const workTypes = [
  { id: "freelance", label: "Freelance gigs" },
  { id: "contract", label: "Contract" },
  { id: "full-time", label: "Full-time" },
  { id: "mentoring", label: "Mentoring" },
] as const;

export const TALENT_LIMITS = { headline: 80, bio: 2000, country: 40, skills: 12, rateMax: 50_000, yearsMax: 40 } as const;

export const TALENT_PAGE_SIZE = 24;

export type ProfileInput = {
  headline: string;
  bio: string;
  country: string;
  skills: string[];
  certifications: string[];
  yearsExperience: number | null;
  openToWork: boolean;
  workTypes: string[];
  rateInr: number | null;
  linkedinUrl: string | null;
  trailheadUrl: string | null;
};

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

const whole = (v: unknown, max: number) => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isInteger(n) && n >= 0 && n <= max ? n : null;
};

/** Only https links to the expected sites for the LinkedIn and Trailhead fields. */
function link(v: unknown, hosts: string[]): string | null {
  if (typeof v !== "string" || !v.trim()) return null;
  try {
    const u = new URL(v.trim());
    const host = u.hostname.toLowerCase();
    if (u.protocol !== "https:" || !hosts.some((h) => host === h || host.endsWith(`.${h}`))) return null;
    return u.toString().slice(0, 300);
  } catch {
    return null;
  }
}

export type CleanResult = { ok: true; value: ProfileInput } | { ok: false; message: string };

export function cleanProfile(input: Record<string, unknown>): CleanResult {
  const bio = typeof input.bio === "string" ? input.bio.trim().slice(0, TALENT_LIMITS.bio) : "";
  const headline = text(input.headline, TALENT_LIMITS.headline);
  const secret = findSecret(`${headline}\n${bio}`);
  if (secret) return { ok: false, message: `Your profile looks like it contains ${secret}. Remove it: other members can read profiles.` };
  const ids = new Set<string>(certifications.map((c) => c.id));
  const types = new Set<string>(workTypes.map((w) => w.id));
  const rawSkills = Array.isArray(input.skills) ? input.skills : [];
  const linkedin = input.linkedinUrl ? link(input.linkedinUrl, ["linkedin.com"]) : null;
  const trailhead = input.trailheadUrl ? link(input.trailheadUrl, ["trailhead.com", "trailblazer.me", "salesforce.com"]) : null;
  if (input.linkedinUrl && !linkedin) return { ok: false, message: "LinkedIn link must start with https://www.linkedin.com/" };
  const blank = (v: unknown) => v === undefined || v === null || v === "";
  const years = whole(input.yearsExperience, TALENT_LIMITS.yearsMax);
  const rate = whole(input.rateInr, TALENT_LIMITS.rateMax);
  if (!blank(input.yearsExperience) && years === null) return { ok: false, message: `Years of experience must be a whole number from 0 to ${TALENT_LIMITS.yearsMax}.` };
  if (!blank(input.rateInr) && rate === null) return { ok: false, message: `Hourly rate must be a whole number of rupees up to ${TALENT_LIMITS.rateMax.toLocaleString("en-IN")}.` };
  if (input.trailheadUrl && !trailhead) return { ok: false, message: "Trailhead link must be an https link on trailhead.com or salesforce.com." };
  return {
    ok: true,
    value: {
      headline,
      bio,
      country: text(input.country, TALENT_LIMITS.country),
      // cleanTags stops at 5; skills allow more, so clean them in chunks of one.
      skills: [...new Set(rawSkills.flatMap((s) => cleanTags([s])))].slice(0, TALENT_LIMITS.skills),
      certifications: Array.isArray(input.certifications) ? [...new Set(input.certifications.filter((c): c is string => typeof c === "string" && ids.has(c)))] : [],
      yearsExperience: years,
      openToWork: input.openToWork === true,
      workTypes: Array.isArray(input.workTypes) ? [...new Set(input.workTypes.filter((w): w is string => typeof w === "string" && types.has(w)))] : [],
      rateInr: rate,
      linkedinUrl: linkedin,
      trailheadUrl: trailhead,
    },
  };
}
