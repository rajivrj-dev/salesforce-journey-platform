import "server-only";
import type { Question } from "@/content/question-bank/types";
import { questions as fundamentals } from "@/content/question-bank/exam-fundamentals";
import { questions as admin } from "@/content/question-bank/exam-admin";
import { questions as pd1 } from "@/content/question-bank/exam-platform-developer-1";
import { questions as pd2 } from "@/content/question-bank/exam-platform-developer-2";

/**
 * Every question an exam can draw from. Only the exam-only banks: the scenario
 * banks are rendered in the browser for practice, so their answers are public.
 * This module is server-only, so exam answers never reach the browser.
 */
const pool: Question[] = [...fundamentals, ...admin, ...pd1, ...pd2];

const byId = new Map(pool.map((q) => [q.id, q]));

export const examQuestion = (id: string) => byId.get(id);

export const examPool = (level: string) => pool.filter((q) => q.level === level);

/** Every exam question, for the community's exam-copy check. Server-only. */
export const examQuestions = () => pool;
