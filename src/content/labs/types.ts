/**
 * Scenario Labs: one GlobalMart situation, evidence, one decision, then a reveal.
 *
 * Lab bodies hold the answers, so they are imported ONLY by the server-only
 * src/lib/lab-bank.ts. Never import a lab body from a client component.
 * The public index (slug, title, track, level) lives in src/content/registry.ts.
 */

/** Evidence the learner reads before deciding. */
export type LabEvidence =
  | { kind: "code"; title: string; lang: string; source: string; note?: string }
  /** Ordered steps: Flow elements, a request sequence or an agent trace. */
  | { kind: "steps"; title: string; steps: string[] }
  | { kind: "table"; title: string; columns: string[]; rows: string[][] }
  | { kind: "text"; title: string; body: string };

export type LabOption = {
  label: string;
  /** "best" = the answer, "possible" = partly right, "wrong" = not the answer. Exactly one "best". */
  verdict: "best" | "possible" | "wrong";
  explanation: string;
};

export type LabBody = {
  /** Same as the registry slug. Stored in lab attempts: never rename or reuse. */
  slug: string;
  /** The situation in plain language. Paragraphs, `code` and **bold**. */
  context: string;
  /** From-scratch foundation labs: the mental model, one step at a time, shown before deciding. */
  mentalModel?: { title: string; body: string }[];
  evidence: LabEvidence[];
  /** What the learner is asked to do in the org. */
  task: string;
  prompt: string;
  /** Exactly 4. Shown in this order. */
  options: LabOption[];
  /** Shown only after a stored submission. */
  reveal: {
    /** Failure conditions: when, at what scale, for whom it breaks. */
    whatBreaks: string[];
    saferDesign: { summary: string; code?: { lang: string; source: string } };
    /** Architect trade-off notes. */
    tradeoffs: string[];
    takeaway: string;
    /** Deep dives or errors worth reading next, as site paths. */
    readNext?: { href: string; label: string }[];
  };
};
