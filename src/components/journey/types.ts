export type JourneyModule = { slug: string; number: number; title: string; summary: string };

export type JourneyLevel = {
  number: number;
  slug: string;
  title: string;
  summary: string;
  status: "available" | "coming-soon";
  rank: string;
  modules: JourneyModule[];
};
