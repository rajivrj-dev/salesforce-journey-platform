import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { levels } from "@/content/registry";
import type { QuestionDifficulty, QuestionTopic } from "@/content/question-bank/types";
import { getBank, topicList } from "@/lib/question-banks";
import { bankExamples, bankTitles, QuestionError, validateQuestion, type QuestionInput } from "@/lib/question-store";

/**
 * Drafts new scenario questions with Claude. Everything it writes lands as a draft
 * that an admin reviews, edits and publishes on /admin/questions: nothing generated
 * goes live, and nothing reaches an exam, without that review.
 */

export const GENERATOR_MODEL = "claude-opus-5-5";

export const isGeneratorConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY);

const MAX_PER_RUN = 8;

const GeneratedQuestion = z.object({
  title: z.string(),
  scenario: z.string(),
  code: z.object({ lang: z.string(), source: z.string() }).nullable(),
  prompt: z.string(),
  choices: z.array(z.object({ label: z.string(), correct: z.boolean(), explanation: z.string() })),
  takeaway: z.string(),
  topics: z.array(z.enum(topicList as [QuestionTopic, ...QuestionTopic[]])),
  minutes: z.number().int().nullable(),
});

const Output = z.object({ questions: z.array(GeneratedQuestion) });

const SYSTEM = `You write scenario questions for a Salesforce career-training site. Learners progress from trainee to principal architect and are tested with realistic production situations at GlobalMart, a fictional global retailer running Sales Cloud, Service Cloud, Experience Cloud, an ERP integration, payments and Agentforce.

Every question must:
- Describe one concrete situation in a few sentences: who noticed what, the numbers, the evidence. Plain language, short sentences. Optionally add evidence as code (apex, soql, js, html, xml, json, text for logs).
- Ask one clear question with exactly 4 options and exactly one correct option. No "all of the above", "none of the above" or options that depend on their order: options are shuffled.
- Make the wrong options plausible mistakes a real admin or developer would make, never jokes or obviously wrong filler.
- Keep the options about the same length and grammatical shape. The correct option must NOT be the longest or the most detailed. In roughly half the questions, make a wrong option the longest one.
- Explain every option in one or two sentences: why it is right, or exactly why it is wrong.
- End with a one- or two-sentence takeaway worth remembering.
- Be technically correct for Salesforce as of late 2026 (use current names, e.g. Agentforce subagents, Flow, Named Credentials with External Credentials). Do not invent features, limits or error messages. If you are not sure a detail is exact, choose a scenario where you are sure.
- Be original: do not copy Salesforce certification exam questions or reuse the titles listed as already in the bank.

Write the scenario and explanations with simple Markdown only: paragraphs, \`code\` and **bold**.`;

export type GenerateRequest = {
  bank: string;
  level?: string;
  difficulty?: QuestionDifficulty;
  topics?: QuestionTopic[];
  count: number;
  focus?: string;
  /** Cancels the request (the daily job uses it when its time is up). */
  signal?: AbortSignal;
};

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Asks Claude for new questions in the bank's style and returns them validated, not yet saved. */
export async function generateQuestions(req: GenerateRequest): Promise<QuestionInput[]> {
  if (!isGeneratorConfigured()) throw new QuestionError("The generator isn't set up yet: add ANTHROPIC_API_KEY in Vercel.", 503);
  const bank = getBank(req.bank);
  if (!bank) throw new QuestionError("Pick a bank.");
  const count = Math.min(MAX_PER_RUN, Math.max(1, Math.floor(req.count) || 1));
  const levelSlug = bank.kind === "practice" && req.level && levels.some((l) => l.slug === req.level) ? req.level : bank.level;
  const level = levels.find((l) => l.slug === levelSlug)!;
  const difficulty = req.difficulty ?? bank.difficulty;
  const topics = (req.topics ?? []).filter((t) => topicList.includes(t));
  const focus = (req.focus ?? "").trim().slice(0, 600);

  const [titles, examples] = await Promise.all([bankTitles(bank.id), bankExamples(bank.id, 2)]);
  const brief = [
    `Write ${count} new ${difficulty} questions for the bank "${bank.title}" (${bank.kind === "exam" ? "a timed, server-graded level exam" : "a practice set where answers are revealed after each pick"}).`,
    `Level ${level.number}: ${level.title}. ${level.summary}`,
    topics.length ? `Topics to cover (spread across them): ${topics.join(", ")}.` : `Choose topics that fit this level. Allowed topic tags: ${topicList.join(", ")}.`,
    focus ? `Admin's focus for this batch: ${focus}` : "",
    titles.length ? `Already in the bank (do not repeat these situations):\n${titles.map((t) => `- ${t}`).join("\n")}` : "",
    examples.length
      ? `Two existing questions from this bank, to match the depth and style (JSON):\n${JSON.stringify(
          examples.map((q) => ({ title: q.title, scenario: q.scenario, code: q.code ?? null, prompt: q.prompt, choices: q.choices, takeaway: q.takeaway, topics: q.topics })),
          null,
          1,
        )}`
      : "",
    "Set minutes to a realistic reading-and-thinking time (1 to 5), or null.",
  ]
    .filter(Boolean)
    .join("\n\n");

  // Stay inside the route's 300 s limit. Streamed, since a large max_tokens needs it.
  const client = new Anthropic({ timeout: 270_000, maxRetries: 0 });
  let response;
  try {
    const stream = client.beta.messages.stream({
      model: GENERATOR_MODEL,
      max_tokens: 32000,
      // If the model declines (a safety false positive on, say, a security incident), retry on the default fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "high", format: betaZodOutputFormat(Output) },
      system: SYSTEM,
      messages: [{ role: "user", content: brief }],
    }, { signal: req.signal });
    response = await stream.finalMessage();
  } catch (e) {
    if (e instanceof Anthropic.APIUserAbortError) throw new QuestionError("Timed out before saving.", 504);
    if (e instanceof Anthropic.AuthenticationError) throw new QuestionError("The Anthropic API key was rejected. Check ANTHROPIC_API_KEY in Vercel.", 502);
    if (e instanceof Anthropic.RateLimitError) throw new QuestionError("The generator is busy (rate limited). Try again in a minute.", 429);
    if (e instanceof Anthropic.APIError) throw new QuestionError(`The generator failed (${e.status ?? "network"}). Try again.`, 502);
    // Structured output that doesn't parse (usually cut off by max_tokens) surfaces as a plain AnthropicError.
    if (e instanceof Anthropic.AnthropicError) throw new QuestionError("The generator's answer was cut off or unreadable. Ask for fewer questions at a time and try again.", 502);
    throw e;
  }
  if (response.stop_reason === "refusal") throw new QuestionError("The model declined this request. Try a different focus.", 422);
  if (response.stop_reason === "max_tokens") throw new QuestionError("The answer was cut off. Ask for fewer questions at a time.", 422);
  const parsed = response.parsed_output;
  if (!parsed) throw new QuestionError("The generator returned something unreadable. Try again.", 502);

  const drafts: QuestionInput[] = [];
  for (const g of parsed.questions.slice(0, count)) {
    try {
      drafts.push(validateQuestion({
        ...g,
        level: levelSlug,
        difficulty,
        topics: g.topics.length ? g.topics : topics,
        // Options are stored in display order on practice pages, so put the right answer anywhere.
        choices: shuffle(g.choices),
      }));
    } catch (e) {
      if (!(e instanceof QuestionError)) throw e; // skip a malformed question, keep the rest
    }
  }
  if (!drafts.length) throw new QuestionError("None of the generated questions passed the format checks. Try again.", 502);
  return drafts;
}
