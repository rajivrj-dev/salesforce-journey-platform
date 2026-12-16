import type { Question, QuestionDifficulty, QuestionTopic } from "./types";

export type { Question, QuestionChoice, QuestionDifficulty, QuestionTopic } from "./types";

/** Every scenario-bank question. Exam-only banks (exam-*.ts) are imported by src/lib/exams directly. */
export const allQuestions: Question[] = [];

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
