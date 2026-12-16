import "server-only";
import { examQuestions } from "@/lib/exam-bank";

/**
 * Stops live exam questions and answers being pasted into the community. Compares 10-word
 * runs of a draft with every exam question's scenario, prompt, options and explanations.
 * Code is left out, since ordinary Apex and SOQL boilerplate would match it. Three or more
 * shared runs (about a dozen words copied in a row) is a copy, not a coincidence.
 */
const RUN = 10;
const MATCHES = 3;

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);

function runs(text: string) {
  const w = words(text);
  const out = new Set<string>();
  for (let i = 0; i + RUN <= w.length; i++) out.add(w.slice(i, i + RUN).join(" "));
  return out;
}

let index: Set<string> | null = null;

function examIndex() {
  if (!index) {
    index = new Set();
    for (const q of examQuestions()) {
      const parts = [q.scenario, q.prompt, q.takeaway, ...q.choices.flatMap((c) => [c.label, c.explanation])];
      for (const part of parts) for (const r of runs(part)) index.add(r);
    }
  }
  return index;
}

/** True when the text looks copied from a live exam question. */
export function looksLikeExamContent(text: string) {
  const idx = examIndex();
  let hits = 0;
  for (const r of runs(text)) if (idx.has(r) && ++hits >= MATCHES) return true;
  return false;
}

export const EXAM_COPY_MESSAGE =
  "This looks copied from a live exam question. Sharing exam questions or answers isn't allowed: explain the idea in your own words instead.";
