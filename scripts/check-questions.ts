// Checks the question banks: unique ids, real level slugs, 4 choices with exactly one correct,
// and flags questions where the correct answer is noticeably the longest (a guessing tell).
// Run: node --experimental-strip-types scripts/check-questions.ts
import { readdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";

const dir = path.resolve("src/content/question-bank");
const levelSlugs = ["fundamentals", "admin", "platform-developer-1", "platform-developer-2", "architect-thinking", "war-rooms", "domain-architectures", "mock-project"];
const seen = new Set<string>();
let errors = 0;
let tells = 0;
let total = 0;
let examTotal = 0;
let correctLongest = 0;
const longest: Record<string, number> = {};

for (const file of readdirSync(dir).filter((f) => f.endsWith(".ts") && !["types.ts", "index.ts"].includes(f))) {
  const mod = await import(pathToFileURL(path.join(dir, file)).href);
  for (const q of mod.questions ?? []) {
    total++;
    const fail = (m: string) => (errors++, console.error(`✗ ${file} ${q.id}: ${m}`));
    if (seen.has(q.id)) fail("duplicate id");
    seen.add(q.id);
    if (!levelSlugs.includes(q.level)) fail(`unknown level ${q.level}`);
    if (q.choices.length !== 4) fail(`${q.choices.length} choices`);
    if (q.choices.filter((c: { correct: boolean }) => c.correct).length !== 1) fail("needs exactly one correct choice");
    const lens = q.choices.map((c: { label: string }) => c.label.length);
    const right = q.choices.findIndex((c: { correct: boolean }) => c.correct);
    const others = lens.filter((_: number, i: number) => i !== right);
    if (file.startsWith("exam-")) {
      examTotal++;
      if (lens[right] >= Math.max(...others)) correctLongest++;
    }
    if (lens[right] > Math.max(...others) * 1.25) {
      tells++;
      longest[file] = (longest[file] ?? 0) + 1;
      console.warn(`! ${q.id}: correct answer is much longer (${lens[right]} vs ${Math.max(...others)})`);
    }
  }
}
console.log(`${total} questions, ${errors} errors, ${tells} length tells`, longest);
// With 4 choices, a fair bank has the correct answer as the longest about 25% of the time.
const share = examTotal ? correctLongest / examTotal : 0;
console.log(`Exam banks: correct answer is the longest choice in ${Math.round(share * 100)}% of questions`);
if (share > 0.35) console.warn("! Too often: test-wise candidates could guess by length. Lengthen some distractors.");
process.exit(errors ? 1 : 0);
