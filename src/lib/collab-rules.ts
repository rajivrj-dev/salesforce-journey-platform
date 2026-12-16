/**
 * Cohorts, peer reviews and Collaboration points. Client-safe.
 * Collaboration points live in the community ledger (rep_event): they never add XP,
 * never count toward ranks or exams, and never appear on the XP leaderboard.
 */
import type { LabTrack } from "@/content/registry";
import type { RepReason } from "@/lib/community-rules";

export type Cohort = {
  slug: string;
  name: string;
  ranks: string;
  summary: string;
  /** Lab tracks the cohort studies together. */
  tracks: LabTrack[];
  /** Community questions with this tag show on the cohort page. */
  tag: string;
};

/** Official cohorts. Member-created study groups can come later. */
export const cohorts: Cohort[] = [
  {
    slug: "admin-dev-fundamentals",
    name: "Admin and Dev fundamentals",
    ranks: "Trainee to Developer",
    summary: "Data modelling, sharing, validation, first automation and debugging, explained from scratch and to each other.",
    tracks: ["foundation"],
    tag: "cohort-fundamentals",
  },
  {
    slug: "builders-scale-ai-flaws",
    name: "Builders: scale and AI flaws",
    ranks: "Senior Developer to Solution Architect",
    summary: "Bulkification, governor limits, integrations and reviewing fast-generated code before production does.",
    tracks: ["ai-flaw"],
    tag: "cohort-builders",
  },
  {
    slug: "architecture-agent-governance",
    name: "Architecture and agent governance",
    ranks: "On-call to Principal Architect",
    summary: "Agent guardrails, human-in-the-loop, least privilege, observability and post-mortems, debated like a design authority.",
    tracks: ["agent-guardrail"],
    tag: "cohort-architecture",
  },
];

export const getCohort = (slug: string) => cohorts.find((c) => c.slug === slug);

export const MAX_COHORTS = 2;

export const REVIEW_LIMITS = { strengths: { min: 10, max: 500 }, risk: { min: 10, max: 600 }, suggestion: { min: 10, max: 600 } } as const;

/** Collaboration categories and the ledger reasons that feed each one. */
export const collabCategories: { id: string; label: string; blurb: string; reasons: RepReason[] }[] = [
  { id: "root-cause", label: "Root-cause breakdowns", blurb: "Explanations others upvoted", reasons: ["explanation_upvoted"] },
  { id: "beginner", label: "Beginner explanations", blurb: "Marked clear for beginners", reasons: ["beginner_clear"] },
  { id: "feedback", label: "Design feedback", blurb: "Peer reviews marked helpful", reasons: ["review_helpful"] },
];

export const collabReasons = collabCategories.flatMap((c) => c.reasons);
