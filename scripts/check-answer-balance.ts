// Run: npx tsx scripts/check-answer-balance.ts  — answer-length and position balance for the scenario banks (exam banks: scripts/check-questions.ts).
import { allQuestions } from "../src/content/question-bank";
import { levels } from "../src/content/registry";

const errors: string[] = [];
const ids = new Set<string>();
let longest = 0;
let shortest = 0;
const pos = [0, 0, 0, 0];
for (const q of allQuestions) {
  if (ids.has(q.id)) errors.push(`duplicate id ${q.id}`);
  ids.add(q.id);
  if (!levels.some((l) => l.slug === q.level)) errors.push(`${q.id}: unknown level ${q.level}`);
  if (q.choices.length !== 4) errors.push(`${q.id}: ${q.choices.length} choices`);
  const correct = q.choices.filter((c) => c.correct);
  if (correct.length !== 1) errors.push(`${q.id}: ${correct.length} correct`);
  const i = q.choices.findIndex((c) => c.correct);
  pos[i]++;
  const lens = q.choices.map((c) => c.label.length);
  if (lens[i] === Math.max(...lens) && lens.filter((l) => l === lens[i]).length === 1) longest++;
  if (lens[i] === Math.min(...lens)) shortest++;
}
console.log(`${allQuestions.length} questions; correct answer is the unique longest in ${longest} (${Math.round((100 * longest) / allQuestions.length)}%)`);
console.log(`correct answer is (joint) shortest in ${shortest} (${Math.round((100 * shortest) / allQuestions.length)}%). Keep both near or below 25%.`);
console.log(`correct position A/B/C/D: ${pos.join("/")}`);
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
