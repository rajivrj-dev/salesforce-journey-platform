/**
 * The Gauntlet: elite multi-stage trials. These types describe trial CONTENT, which holds the
 * answers, so trial files may only be imported by server-only code (src/lib/gauntlet-bank.ts).
 * Public metadata lives in ./catalog.ts.
 *
 * Ids (trial slugs, stage ids, item ids) are stored in attempts: never rename or reuse one.
 */

export type GauntletOption = {
  label: string;
  /** single/multi: part of the right answer. order: ignored (the listed order is the right order). */
  correct?: boolean;
  /** single only: points for picking it, overriding correct ? item.points : 0 (partial credit on decisions). */
  score?: number;
  /** A critical call: picking it fails the whole trial, whatever the score. Never revealed on a fail. */
  fatal?: boolean;
  /** single only (decisions): the stage this choice leads to. */
  next?: string;
  /** single only (decisions): what happened because of this choice, shown at the top of the next stage. */
  consequence?: string;
  /** Why this option is right or wrong. Only shown after a pass. */
  explanation: string;
};

export type GauntletItem = {
  /** Stable, unique across all trials, e.g. "bfm-1-defects". */
  id: string;
  /**
   * single: pick one. multi: pick every correct option (exact set, no partial credit).
   * order: put the options in the right sequence (exact order, no partial credit); options are listed in the right order.
   */
  kind: "single" | "multi" | "order";
  prompt: string;
  code?: { lang: string; source: string };
  options: GauntletOption[];
  points: number;
};

export type GauntletStage = {
  id: string;
  title: string;
  /** Clock for this stage. Running out fails the trial. */
  minutes: number;
  /** The situation, in the small Markdown subset of RichText (paragraphs, `code`, **bold**). */
  briefing: string;
  /** Evidence: a log, code or metadata. */
  evidence?: { lang: string; source: string };
  items: GauntletItem[];
  /** Next stage when no decision in this stage chooses one. Omit on the last stage. */
  next?: string;
  /** One or two sentences to remember, shown in the debrief after a pass. */
  lesson: string;
};

export type GauntletTrial = {
  slug: string;
  /** The first stage. */
  start: string;
  stages: GauntletStage[];
  /** Public sources for facts or real events the trial draws on. */
  sources: { label: string; url: string }[];
};
