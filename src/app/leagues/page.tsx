import type { Metadata } from "next";
import LeagueView from "./league-view";

export const metadata: Metadata = { title: "Weekly league" };

/** This week's league group: live table, promotion and relegation zones, and the tier ladder. */
export default function LeaguesPage() {
  return <LeagueView />;
}
