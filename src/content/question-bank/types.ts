/**
 * Shared question format for scenario sets (/scenarios) and timed level exams.
 * Ids are stored server-side in exam attempts: never rename or reuse an id.
 *
 * The bank files in this folder are now only the SEED for the "question" table
 * (src/lib/question-store.ts): each question is inserted once by id, and after
 * that it is edited at /admin/questions. Changing a file here does not change a
 * question that is already in the database; add new questions from the admin page.
 */

export type QuestionDifficulty = "Beginner" | "Intermediate" | "Expert";

export type QuestionTopic =
  | "Admin"
  | "Data Model"
  | "Security"
  | "Flow"
  | "Reporting"
  | "Data"
  | "Apex"
  | "Triggers"
  | "SOQL"
  | "Testing"
  | "LWC"
  | "Async"
  | "Events"
  | "Integration"
  | "Large Data"
  | "Architecture"
  | "DevOps"
  | "Production Support";

export type QuestionChoice = {
  label: string;
  correct: boolean;
  explanation: string;
};

export type Question = {
  /** Stable, globally unique, e.g. "adm-beg-007". */
  id: string;
  difficulty: QuestionDifficulty;
  /** Level slug from src/content/registry.ts (levels[].slug). */
  level: string;
  topics: QuestionTopic[];
  title: string;
  /** The situation, in plain text or simple Markdown (paragraphs, `code`, **bold**). */
  scenario: string;
  /** Optional evidence: code, a log excerpt or metadata. */
  code?: { lang: string; source: string };
  prompt: string;
  /** Exactly 4 choices, exactly one correct. Safe to shuffle (no "all of the above"). */
  choices: QuestionChoice[];
  /** One or two sentences to remember after answering. */
  takeaway: string;
  minutes?: number;
};
