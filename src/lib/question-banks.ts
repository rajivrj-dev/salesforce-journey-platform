/**
 * The question banks and their rules. Client-safe: no questions or answers here.
 * Practice banks render on /scenarios with their answers in the browser.
 * Exam banks (one per level) are read only on the server by the level exams.
 */
import { levels } from "@/content/registry";
import type { QuestionDifficulty, QuestionTopic } from "@/content/question-bank/types";

export type BankKind = "practice" | "exam";
export type QuestionStatus = "draft" | "published" | "retired";

export type BankInfo = {
  id: string;
  kind: BankKind;
  title: string;
  /** New question ids are `${prefix}-NNN`. */
  prefix: string;
  /** Level new questions default to. */
  level: string;
  difficulty: QuestionDifficulty;
};

const practice: BankInfo[] = [
  { id: "admin-beginner", kind: "practice", title: "Practice: your first month as admin", prefix: "adm-beg", level: "admin", difficulty: "Beginner" },
  { id: "support-beginner", kind: "practice", title: "Practice: production support rota", prefix: "ops-beg", level: "fundamentals", difficulty: "Beginner" },
  { id: "developer-intermediate", kind: "practice", title: "Practice: Apex and LWC code review", prefix: "dev-int", level: "platform-developer-1", difficulty: "Intermediate" },
  { id: "async-integration-intermediate", kind: "practice", title: "Practice: async jobs, events and callouts", prefix: "int-int", level: "platform-developer-2", difficulty: "Intermediate" },
  { id: "architecture-expert", kind: "practice", title: "Practice: architecture decisions", prefix: "arc-exp", level: "architect-thinking", difficulty: "Expert" },
  { id: "incidents-expert", kind: "practice", title: "Practice: incident command", prefix: "inc-exp", level: "war-rooms", difficulty: "Expert" },
];

const examPrefix: Record<string, string> = {
  fundamentals: "exam-fun",
  admin: "exam-adm",
  "platform-developer-1": "exam-pd1",
  "platform-developer-2": "exam-pd2",
  "architect-thinking": "exam-arc",
  "war-rooms": "exam-war",
  "domain-architectures": "exam-dom",
  "mock-project": "exam-mock",
};

const examDifficulty = (n: number): QuestionDifficulty => (n <= 1 ? "Beginner" : n <= 3 ? "Intermediate" : "Expert");

const exam: BankInfo[] = levels.map((l) => ({
  id: `exam-${l.slug}`,
  kind: "exam",
  title: `Exam: Level ${l.number} ${l.title}`,
  prefix: examPrefix[l.slug] ?? `exam-${l.slug}`,
  level: l.slug,
  difficulty: examDifficulty(l.number),
}));

export const questionBanks: BankInfo[] = [...practice, ...exam];

export const getBank = (id: string) => questionBanks.find((b) => b.id === id);

export const levelSlugs = levels.map((l) => l.slug);

export const difficulties: QuestionDifficulty[] = ["Beginner", "Intermediate", "Expert"];

export const topicList: QuestionTopic[] = [
  "Admin",
  "Data Model",
  "Security",
  "Flow",
  "Reporting",
  "Data",
  "Apex",
  "Triggers",
  "SOQL",
  "Testing",
  "LWC",
  "Async",
  "Events",
  "Integration",
  "Large Data",
  "Architecture",
  "DevOps",
  "Production Support",
];

/** The correct option is a giveaway when it is this much longer than the longest wrong one. */
export const LENGTH_TELL_RATIO = 1.25;

/** Per-bank target: the correct option should be the longest in about a quarter of questions. */
export const LONGEST_SHARE_LIMIT = 0.35;

export type ChoiceInput = { label: string; correct: boolean; explanation: string };

/** True when the right answer stands out by length, so a test-wise guesser could pick it. */
export function lengthTell(choices: ChoiceInput[]): boolean {
  const right = choices.findIndex((c) => c.correct);
  if (right < 0) return false;
  const others = choices.filter((_, i) => i !== right).map((c) => c.label.trim().length);
  return choices[right].label.trim().length > Math.max(...others) * LENGTH_TELL_RATIO;
}

export const isLongest = (choices: ChoiceInput[]) => {
  const right = choices.findIndex((c) => c.correct);
  if (right < 0) return false;
  const len = choices[right].label.trim().length;
  return choices.every((c, i) => i === right || c.label.trim().length <= len);
};
