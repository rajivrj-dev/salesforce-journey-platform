/**
 * Public, client-safe facts about each Gauntlet trial. No answers here: trial content lives in
 * ./trials and is only read on the server. Slugs are stored in attempts and completions
 * ("gauntlet:<slug>"): never rename or reuse one.
 */
export type GauntletTrialMeta = {
  slug: string;
  title: string;
  tagline: string;
  /** The setting, two or three sentences. */
  premise: string;
  domains: string[];
  /** Stages on every path through the trial. */
  stages: number;
  /** Total of the stage clocks. */
  minutes: number;
  badge: { name: string; icon: string };
  /** "Real public event" when a stage is modelled on one (sources are listed on the trial). */
  basis: "Illustrative" | "Inspired by a real public event";
};

export const gauntletTrials: GauntletTrialMeta[] = [
  {
    slug: "black-friday-meltdown",
    title: "Black Friday Meltdown",
    tagline: "Async jobs, a payment gateway and 400,000 orders. The clock is already running.",
    premise:
      "02:07 on Black Friday. GlobalMart's order pipeline is failing in production, the payment gateway is throttling, and finance is watching the duplicate-charge count. You are the on-call architect.",
    domains: ["Async Apex", "Platform Events", "Integration", "Governor limits"],
    stages: 4,
    minutes: 29,
    badge: { name: "Meltdown Survivor", icon: "🌋" },
    basis: "Illustrative",
  },
  {
    slug: "fifty-million-rows",
    title: "Fifty Million Rows",
    tagline: "Selectivity, skew, locks and archiving at a scale where nothing is forgiving.",
    premise:
      "GlobalMart's Shipment object passed 52 million rows. Queries that flew in UAT now throw, the nightly batch dies, and every new report times out. Fix it without losing a single record.",
    domains: ["Large data volumes", "SOQL", "Batch Apex", "Big Objects"],
    stages: 4,
    minutes: 29,
    badge: { name: "Data Titan", icon: "🗄️" },
    basis: "Illustrative",
  },
  {
    slug: "the-merger",
    title: "The Merger",
    tagline: "Two orgs, one customer base, 18 months, and an API budget that won't stretch.",
    premise:
      "GlobalMart has bought NorthPeak Outdoor, which runs its own Salesforce org. Sales wants one view of every customer on day one, and the board wants no big-bang migration.",
    domains: ["Multi-org", "Change Data Capture", "Identity", "Integration design"],
    stages: 4,
    minutes: 29,
    badge: { name: "Merger Architect", icon: "🤝" },
    basis: "Illustrative",
  },
  {
    slug: "breach-at-midnight",
    title: "Breach at Midnight",
    tagline: "Stolen tokens, a leaky guest page and a disclosure clock. Every minute counts.",
    premise:
      "Event Monitoring lights up at midnight: a third-party integration is exporting customer data from Tor exit nodes. Then a second hole turns up on the public site. You run the security war room.",
    domains: ["Security", "OAuth", "Event Monitoring", "Experience Cloud"],
    stages: 4,
    minutes: 29,
    badge: { name: "Breach Hunter", icon: "🕵️" },
    basis: "Inspired by a real public event",
  },
  {
    slug: "rogue-agent",
    title: "Rogue Agent",
    tagline: "An AI service agent that refunds anyone who asks nicely. Contain it, then make it safe at scale.",
    premise:
      "GlobalMart's Agentforce service agent issued 312 refunds to the wrong people overnight, and a lead form is feeding it hidden instructions. Fix the guardrails without switching AI off for good.",
    domains: ["Agentforce", "Prompt injection", "Permissions", "Testing"],
    stages: 4,
    minutes: 29,
    badge: { name: "Agent Tamer", icon: "🤖" },
    basis: "Inspired by a real public event",
  },
];

/** Earned by clearing every trial. */
export const ultimateBadge = { id: "gauntlet-legend", name: "Gauntlet Legend", icon: "👑" };

export const gauntletTrial = (slug: string) => gauntletTrials.find((t) => t.slug === slug);
