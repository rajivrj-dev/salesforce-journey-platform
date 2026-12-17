import "server-only";
import { examQuestions } from "@/lib/exam-bank";
import { onQuestionsChanged } from "@/lib/question-store";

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

/** Rebuilt every few minutes, and at once when an admin changes a question on this instance. */
const INDEX_TTL_MS = 5 * 60_000;
let index: { at: number; runs: Set<string> } | null = null;
onQuestionsChanged(() => (index = null));

async function examIndex() {
  if (!index || Date.now() - index.at > INDEX_TTL_MS) {
    const set = new Set<string>();
    let list;
    try {
      list = await examQuestions();
    } catch (e) {
      // Don't block community posts on a database hiccup: keep the last index and retry in a minute.
      console.error("[exam-guard] could not load exam questions", e);
      if (index) {
        index.at = Date.now() - INDEX_TTL_MS + 60_000;
        return index.runs;
      }
      return set;
    }
    for (const q of list) {
      const parts = [q.scenario, q.prompt, q.takeaway, ...q.choices.flatMap((c) => [c.label, c.explanation])];
      for (const part of parts) for (const r of runs(part)) set.add(r);
    }
    index = { at: Date.now(), runs: set };
  }
  return index.runs;
}

/** True when the text looks copied from a live exam question. */
export async function looksLikeExamContent(text: string) {
  const idx = await examIndex();
  let hits = 0;
  for (const r of runs(text)) if (idx.has(r) && ++hits >= MATCHES) return true;
  return false;
}

export const EXAM_COPY_MESSAGE =
  "This looks copied from a live exam question. Sharing exam questions or answers isn't allowed: explain the idea in your own words instead.";
