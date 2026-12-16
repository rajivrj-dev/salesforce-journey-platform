import type { Metadata } from "next";
import { levels, modulesForLevel } from "@/content/registry";
import JourneyExplorer from "@/components/journey/journey-explorer";
import type { JourneyLevel } from "@/components/journey/types";

export const metadata: Metadata = { title: "Journey map (preview)" };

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
  return <JourneyExplorer levels={data} />;
}
