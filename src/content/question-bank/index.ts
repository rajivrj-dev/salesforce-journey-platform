import type { Question, QuestionDifficulty, QuestionTopic } from "./types";
import { questions as adminBeginner } from "./admin-beginner";
import { questions as supportBeginner } from "./support-beginner";
import { questions as developerIntermediate } from "./developer-intermediate";
import { questions as asyncIntegrationIntermediate } from "./async-integration-intermediate";
import { questions as architectureExpert } from "./architecture-expert";
import { questions as incidentsExpert } from "./incidents-expert";

export type { Question, QuestionChoice, QuestionDifficulty, QuestionTopic } from "./types";

/** Banks by name, used by <QuestionSet bank="..."/> on /scenarios pages. */
export const banks = {
  "admin-beginner": adminBeginner,
  "support-beginner": supportBeginner,
  "developer-intermediate": developerIntermediate,
  "async-integration-intermediate": asyncIntegrationIntermediate,
  "architecture-expert": architectureExpert,
  "incidents-expert": incidentsExpert,
} satisfies Record<string, Question[]>;

export type BankName = keyof typeof banks;

/** Every scenario-bank question. Exam-only banks (exam-*.ts) are imported by src/lib/exams directly. */
export const allQuestions: Question[] = Object.values(banks).flat();

export function questionsBy(filter: { difficulty?: QuestionDifficulty; level?: string; topics?: QuestionTopic[]; set?: string[] } = {}): Question[] {
  return allQuestions.filter(
    (q) =>
      (!filter.difficulty || q.difficulty === filter.difficulty) &&
      (!filter.level || q.level === filter.level) &&
      (!filter.topics || filter.topics.some((t) => q.topics.includes(t))) &&
      (!filter.set || filter.set.includes(q.id)),
  );
}

export const getQuestion = (id: string) => allQuestions.find((q) => q.id === id);
