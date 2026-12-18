import type { Metadata } from "next";
import { levels } from "@/content/registry";
import { getCatalog } from "@/lib/catalog";
import { modulesForLevel } from "@/lib/catalog-data";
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

export default async function JourneyPage() {
  const cat = await getCatalog();
  const { modules, deepDives, warRooms, decisions, scenarioSets } = cat;
  const data: JourneyLevel[] = levels.map((l) => ({
    ...l,
    rank: ranks[l.slug] ?? l.title,
    modules: modulesForLevel(cat, l.slug).map(({ slug, number, title, summary }) => ({ slug, number, title, summary })),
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
