import "server-only";
import { examSnapshot } from "@/lib/question-store";

/**
 * Every question an exam can draw from: published rows of the exam-only banks
 * (kind "exam" in the question table). Scenario banks are rendered in the browser
 * for practice, so their answers are public and they never feed an exam.
 * This module is server-only, so exam answers never reach the browser.
 */
export const examBank = examSnapshot;

export async function examPoolSize(level: string) {
  return (await examSnapshot()).pool(level).length;
}

/** Every exam question (retired too), for the community's exam-copy check. Server-only. */
export async function examQuestions() {
  return (await examSnapshot()).guarded();
}
