/**
 * Level exam rules. Client-safe: holds no questions or answers.
 * Questions live in src/content/question-bank and are only read on the server.
 */

export type ExamRules = {
  /** Questions drawn at random for each attempt. */
  questions: number;
  minutes: number;
  /** Percentage needed to pass, 0-100. */
  passPct: number;
  /** Wait after a failed attempt before the next one. */
  cooldownMinutes: number;
};

const standard: ExamRules = { questions: 15, minutes: 20, passPct: 70, cooldownMinutes: 10 };

/** Levels that have an exam. Add a level here once it has at least `questions` exam questions. */
export const examRules: Record<string, ExamRules> = {
  fundamentals: { ...standard, questions: 12, minutes: 15 },
  admin: standard,
  "platform-developer-1": { ...standard, passPct: 72 },
  "platform-developer-2": { ...standard, passPct: 75 },
  // Levels 4-7: 18 seeded questions each (2026-12-18), so attempts draw 15 of 18 and differ.
  "architect-thinking": { ...standard, minutes: 25, passPct: 75 },
  "war-rooms": { ...standard, minutes: 25, passPct: 75 },
  "domain-architectures": { ...standard, minutes: 25, passPct: 75 },
  "mock-project": { ...standard, minutes: 25, passPct: 75 },
};

export const examLevels = () => Object.keys(examRules);

/** Seconds of network slack accepted after the timer runs out. */
export const SUBMIT_GRACE_SECONDS = 30;
