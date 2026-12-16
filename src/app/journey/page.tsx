import type { Metadata } from "next";
import { decisions, deepDives, levels, modules, modulesForLevel, scenarioSets, warRooms } from "@/content/registry";
import { Achievements } from "@/components/journey/achievements";
import JourneyExplorer from "@/components/journey/journey-explorer";
import type { JourneyLevel } from "@/components/journey/types";

export const metadata: Metadata = { title: "My journey" };

// Career ranks from the gamified roadmap, one per level.
const ranks: Record<string, string> = {
  fundamentals: "Trainee",
  admin: "Junior Admin",
  "platform-developer-1": "Developer",
  "platform-developer-2": "Senior Developer",
  "architect-thinking": "Solution Architect",
  "war-rooms": "On-call Architect",
  "domain-architectures": "Domain Architect",
  "mock-project": "Principal Architect",
};

export default function JourneyPage() {
  const data: JourneyLevel[] = levels.map((l) => ({
    ...l,
    rank: ranks[l.slug] ?? l.title,
    modules: modulesForLevel(l.slug).map(({ slug, number, title, summary }) => ({ slug, number, title, summary })),
  }));
  const totals = {
    module: modules.length,
    "deep-dive": deepDives.length,
    "war-room": warRooms.length,
    decision: decisions.length,
    scenario: scenarioSets.length,
  };
  return (
    <>
      <JourneyExplorer levels={data} />
      <Achievements totals={totals} />
    </>
  );
}
