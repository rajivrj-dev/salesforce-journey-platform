/**
 * Compatibility entry point for the redesign's UI. Progress now comes from the
 * account-backed provider (src/components/progress-provider.tsx); rules live in
 * src/lib/gamification.ts.
 */
import type { Progress } from "@/components/progress-provider";
import type { BadgeTone } from "@/lib/gamification";

export { useProgress, type Progress } from "@/components/progress-provider";
export { XP, ARCHITECT_XP, ranks as RANKS, type ActivityKind, type Rank } from "@/lib/gamification";

export type BadgeView = { id: string; name: string; desc: string; earned: boolean; icon: string; tone: BadgeTone; level?: number };

/** Every badge (one per level plus achievements) with whether it is earned. */
export function badgesFor(p: Progress): BadgeView[] {
  return p.badges.map((b) => ({
    id: b.id,
    name: b.name,
    desc: b.description,
    earned: b.value === 1,
    icon: b.icon,
    tone: b.tone,
    level: b.level,
  }));
}
