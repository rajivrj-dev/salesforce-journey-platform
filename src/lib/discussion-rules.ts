/**
 * Post-submit discussions: shared by the server and the browser. Client-safe.
 * A discussion is tied to one lab, war room or decision by its ref, e.g. "lab:ai-erp-flow-retry".
 */
import type { Catalog } from "@/lib/catalog-data";
import type { ExplanationFields } from "@/db/schema";

export type DiscussionKind = "lab" | "war-room" | "decision";
export type TrapTag = ExplanationFields["trap"];

export const trapTags: { id: TrapTag; label: string }[] = [
  { id: "bulk-scale", label: "Bulk scale" },
  { id: "sharing-permissions", label: "Sharing and permissions" },
  { id: "agent-guardrails", label: "Agent guardrails" },
  { id: "edge-cases", label: "Edge cases" },
  { id: "other", label: "Other org caveat" },
];

export const trapLabel = (t: TrapTag) => trapTags.find((x) => x.id === t)?.label ?? "Other";

export const EXPLANATION_LIMITS = {
  rootCause: { min: 30, max: 1500 },
  option: 200,
  why: { min: 20, max: 1000 },
  trapNote: 400,
} as const;

/** Top explanations need at least this score. */
export const TOP_MIN_SCORE = 1;
export const TOP_COUNT = 3;

const sources = (cat: Catalog): Record<DiscussionKind, { slug: string; title: string }[]> => ({ lab: cat.labs, "war-room": cat.warRooms, decision: cat.decisions });
const paths: Record<DiscussionKind, string> = { lab: "/labs", "war-room": "/war-rooms", decision: "/decisions" };

/** The content a ref points at, or null when it names nothing on the site. */
export function parseRef(ref: unknown, cat: Catalog): { kind: DiscussionKind; slug: string; title: string; href: string } | null {
  if (typeof ref !== "string") return null;
  const i = ref.indexOf(":");
  const kind = ref.slice(0, i) as DiscussionKind;
  const slug = ref.slice(i + 1);
  const all = sources(cat);
  if (!Object.hasOwn(all, kind)) return null;
  const item = all[kind].find((s) => s.slug === slug);
  return item ? { kind, slug, title: item.title, href: `${paths[kind]}/${slug}#discussion` } : null;
}

/** The Markdown copy kept in answer.body, so search, moderation and excerpts keep working. */
export function explanationMarkdown(f: ExplanationFields) {
  return [
    `**Root cause: what breaks**\n\n${f.rootCause}`,
    `**Why I ruled out the closest option**${f.ruledOut.option ? ` (${f.ruledOut.option})` : ""}\n\n${f.ruledOut.why}`,
    `**AI trap or org caveat: ${trapLabel(f.trap)}**${f.trapNote ? `\n\n${f.trapNote}` : ""}`,
  ].join("\n\n");
}
