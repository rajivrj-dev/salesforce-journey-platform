import type { LabTrack } from "@/content/registry";

/** Colours per lab track, shared by the index and the lab page. */
export const trackStyle: Record<LabTrack, { label: string; chip: string; header: string; accent: string; dot: string }> = {
  foundation: {
    label: "From-scratch foundation",
    chip: "bg-brand-50 text-brand-700",
    header: "from-ink-900 via-ink-700 to-brand-700",
    accent: "text-brand-200",
    dot: "bg-brand-500",
  },
  "ai-flaw": {
    label: "Spot the AI build flaw",
    chip: "bg-gold-100 text-gold-600",
    header: "from-ink-900 via-ink-900 to-amber-900",
    accent: "text-gold-400",
    dot: "bg-gold-500",
  },
  "agent-guardrail": {
    label: "Agent guardrails",
    chip: "bg-violet-50 text-violet-700",
    header: "from-ink-900 via-ink-900 to-violet-900",
    accent: "text-violet-300",
    dot: "bg-violet-500",
  },
};
