import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { ContentError, deadlineKinds, errorCategories, incidentCategories, roleIds, validateContent, type ContentInput } from "@/lib/content-kinds";
import { kindExamples, kindTitles, publishedCards } from "@/lib/content-store";
import { allowedComponents, mdxProblem } from "@/lib/mdx-content";
import { GENERATOR_MODEL, isGeneratorConfigured } from "@/lib/question-generator";

/**
 * Writes new library entries with Claude for the daily job: incidents, errors and release-note changes.
 * Real-world items (public incidents, release changes) are researched with web search first, then
 * written from those notes, so every claim has a source. Everything is validated like an admin save.
 */

type Kind = "incident" | "error" | "deadline" | "highlight" | "cert-update";

const HOUSE = `You write for a Salesforce career-training site. Learners progress from trainee to principal architect and learn from realistic production situations at GlobalMart, a fictional global retailer running Sales Cloud, Service Cloud, Experience Cloud, an ERP integration, payments and Agentforce.

Style: plain language, short sentences, concrete numbers. Be technically correct for Salesforce as of late 2026 and use current names (Agentforce subagents, Flow, Named Credentials with External Credentials). Never invent features, limits, error messages, dates or events; if you are not sure a detail is exact, leave it out or pick a subject you are sure about.`;

const MDX_RULES = `The body is MDX: Markdown plus only these components: ${allowedComponents.join(", ")}.
- <Callout type="note|bug|architect" title="...">text</Callout>
- <DebugFlow steps={["step", "step"]} />
- <ChoiceQuiz question="..." choices={[{ label: "...", verdict: "best", explanation: "..." }, { label: "...", verdict: "possible", explanation: "..." }, { label: "...", verdict: "wrong", explanation: "..." }]} />
Attribute values must be plain strings, arrays or objects (no variables or functions). No import/export. Never use { or } in normal text: write code in fenced code blocks. In a ChoiceQuiz, keep the options about the same length and don't make the best one the longest.`;

const client = () => new Anthropic({ timeout: 240_000, maxRetries: 1 });

function apiError(e: unknown): never {
  if (e instanceof Anthropic.APIUserAbortError) throw new ContentError("Timed out before saving.", 504);
  if (e instanceof Anthropic.AuthenticationError) throw new ContentError("The Anthropic API key was rejected. Check ANTHROPIC_API_KEY in Vercel.", 502);
  if (e instanceof Anthropic.RateLimitError) throw new ContentError("The generator is rate limited. Try again later.", 429);
  if (e instanceof Anthropic.APIError) throw new ContentError(`The generator failed (${e.status ?? "network"}).`, 502);
  if (e instanceof Anthropic.AnthropicError) throw new ContentError("The generator's answer was cut off or unreadable.", 502);
  throw e;
}

/** One structured-output call. */
async function write<T extends z.ZodType>(schema: T, system: string, brief: string, signal?: AbortSignal): Promise<z.infer<T>> {
  let response;
  try {
    response = await client()
      .beta.messages.stream({
        model: GENERATOR_MODEL,
        max_tokens: 32000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "high", format: betaZodOutputFormat(schema) },
        system,
        messages: [{ role: "user", content: brief }],
      }, { signal })
      .finalMessage();
  } catch (e) {
    apiError(e);
  }
  if (response.stop_reason === "refusal") throw new ContentError("The model declined this request.", 422);
  if (response.stop_reason === "max_tokens") throw new ContentError("The answer was cut off.", 422);
  if (!response.parsed_output) throw new ContentError("The generator returned something unreadable.", 502);
  return response.parsed_output as z.infer<T>;
}

/**
 * Researches a question on the web and returns plain-text notes with source links.
 * Kept separate from the structured write, because search citations and structured outputs can't share a request.
 */
async function research(question: string, allowedDomains?: string[], signal?: AbortSignal): Promise<string> {
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: question }];
  const tools: Anthropic.Beta.BetaToolUnion[] = [
    { type: "web_search_20260318", name: "web_search", max_uses: 6, ...(allowedDomains ? { allowed_domains: allowedDomains } : {}) },
  ];
  let response;
  try {
    for (let i = 0; i < 4; i++) {
      response = await client()
        .beta.messages.stream({
          model: GENERATOR_MODEL,
          max_tokens: 16000,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          output_config: { effort: "medium" },
          system: `${HOUSE}\n\nYou are researching. Use web search, prefer official and primary sources, and report only what the sources say. Finish with notes: each fact on its own line followed by the https link it came from. Say plainly if you found nothing solid.`,
          tools,
          messages,
        }, { signal })
        .finalMessage();
      if (response.stop_reason !== "pause_turn") break;
      messages.push({ role: "assistant", content: response.content });
    }
  } catch (e) {
    apiError(e);
  }
  if (!response || response.stop_reason === "pause_turn") throw new ContentError("Research didn't finish in time.", 504);
  if (response.stop_reason === "refusal") throw new ContentError("The model declined the research request.", 422);
  return response.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .slice(0, 20_000);
}

const Source = z.object({ label: z.string(), url: z.string(), official: z.boolean() });

const Entry = z.object({
  title: z.string(),
  summary: z.string(),
  body: z.string(),
});

/** Validates a generated entry like an admin save, including the MDX safety check. Returns null when it doesn't pass. */
async function accept(kind: Kind, raw: Record<string, unknown>): Promise<ContentInput | null> {
  try {
    const input = validateContent(kind, raw);
    if (input.body && (await mdxProblem(input.body))) return null;
    return input;
  } catch (e) {
    if (e instanceof ContentError) return null;
    throw e;
  }
}

const examplesJson = (list: { title: string; summary: string; meta: unknown; body: string }[]) =>
  JSON.stringify(
    list.map((e) => ({ title: e.title, summary: e.summary, meta: e.meta, body: e.body })),
    null,
    1,
  );

/* ---------- Incidents ---------- */

export async function generateIncident(real: boolean, signal?: AbortSignal): Promise<ContentInput> {
  if (!isGeneratorConfigured()) throw new ContentError("The generator isn't set up yet: add ANTHROPIC_API_KEY in Vercel.", 503);
  const [titles, examples] = await Promise.all([kindTitles("incident"), kindExamples("incident", 1, { kind: real ? "Real public event" : "Illustrative" })]);
  const have = titles.map((t) => `- ${t}`).join("\n");
  const Out = z.object({
    incident: Entry.extend({ org: z.string(), year: z.string(), category: z.enum(incidentCategories) }),
  });
  let notes = "";
  if (real) {
    notes = await research(
      `Find one real, publicly documented production incident from the last few years that holds a lesson for Salesforce teams: a Salesforce platform incident or security campaign affecting Salesforce customers, or a major cloud, SaaS or deployment failure elsewhere. It must have a published root-cause analysis or solid reporting. Avoid these, which are already covered:\n${have}\n\nReport: what happened, the date, the impact, the root cause, the fixes announced, and the source links.`,
      undefined,
      signal,
    );
  }
  const brief = [
    real
      ? `Write one Incident Library entry about the real event in the research notes below. Use only facts from the notes, and end the body with a "## Sources" list of the https links you used (official ones first). If the notes found nothing solid, write about the best-sourced event in them.`
      : `Write one illustrative incident that happened at GlobalMart (fictional). Make it realistic and specific, and different from the ones already in the library.`,
    `Body sections, in order: a Callout saying it is ${real ? 'a "Real public event" with what it is based on' : 'an "Illustrative incident" at GlobalMart'}; "## What happened"; "## Root cause"; ${real ? '"## The fixes they announced"' : '"## How the team fixed it"'}; a DebugFlow of the investigation; "## Lessons for Salesforce teams" (3-4 bullets); a ChoiceQuiz with a GlobalMart decision; ${real ? '"## Sources"' : "no sources section"}.`,
    `Title: short and memorable (under 60 characters), not the company name. Summary: one sentence. org: who it happened to${real ? "" : ' ("GlobalMart (fictional)")'}. year: ${real ? "the year it happened" : '"Illustrative"'}.`,
    `Already in the library (don't repeat):\n${have}`,
    examples.length ? `An existing entry to match in depth and style:\n${examplesJson(examples)}` : "",
    real ? `Research notes:\n${notes}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  const { incident } = await write(Out, `${HOUSE}\n\n${MDX_RULES}`, brief, signal);
  const input = await accept("incident", {
    title: incident.title,
    summary: incident.summary,
    body: incident.body,
    meta: { kind: real ? "Real public event" : "Illustrative", org: real ? incident.org : "GlobalMart (fictional)", when: real ? incident.year : "Illustrative", category: incident.category },
  });
  if (!input) throw new ContentError("The generated incident didn't pass the format checks.", 502);
  return input;
}

/* ---------- Errors ---------- */

export async function generateError(signal?: AbortSignal): Promise<ContentInput> {
  if (!isGeneratorConfigured()) throw new ContentError("The generator isn't set up yet: add ANTHROPIC_API_KEY in Vercel.", 503);
  const [titles, examples] = await Promise.all([kindTitles("error"), kindExamples("error", 1)]);
  const Out = z.object({ error: Entry.extend({ category: z.enum(errorCategories) }) });
  const brief = [
    "Write one Error Encyclopedia entry for a real Salesforce error message that admins, developers or integration engineers hit in production. The title is the error code or message exactly as Salesforce shows it. Summary: one sentence on what it means.",
    'Body sections, in order: "## Error message as shown" (a text code block with the exact message), "## What it means", "## Common causes", "## How to reproduce" (numbered steps), "## How to fix" (numbered), "## Architect recommendation" (a Callout type="architect"), "## Related" (links only to /errors/<slug> pages listed below, or none).',
    `Already covered (don't repeat; you may link these as /errors/<slug>):\n${(await publishedCards("error")).map((e) => `- ${e.title} → /errors/${e.slug}`).join("\n")}`,
    titles.length ? `Every title in the library, drafts included:\n${titles.map((t) => `- ${t}`).join("\n")}` : "",
    examples.length ? `An existing entry to match in depth and style:\n${examplesJson(examples)}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  const { error } = await write(Out, `${HOUSE}\n\n${MDX_RULES}`, brief, signal);
  const input = await accept("error", { title: error.title, summary: error.summary, body: error.body, meta: { category: error.category } });
  if (!input) throw new ContentError("The generated error entry didn't pass the format checks.", 502);
  return input;
}

/* ---------- Release notes ---------- */

const OFFICIAL = ["salesforce.com", "help.salesforce.com", "admin.salesforce.com", "developer.salesforce.com", "trailhead.salesforce.com", "trailheadacademy.salesforce.com", "status.salesforce.com"];

/** Checks official sources for release changes the site doesn't list yet. Returns new entries, never edits. */
export async function generateReleaseChanges(today: string, signal?: AbortSignal): Promise<{ kind: Kind; input: ContentInput }[]> {
  if (!isGeneratorConfigured()) throw new ContentError("The generator isn't set up yet: add ANTHROPIC_API_KEY in Vercel.", 503);
  const [deadlines, highlights, certs] = await Promise.all([kindTitles("deadline"), kindTitles("highlight"), kindTitles("cert-update")]);
  const known = [...deadlines, ...highlights, ...certs].map((t) => `- ${t}`).join("\n");
  const notes = await research(
    `Today is ${today}. Check Salesforce's official release notes, release updates, admin and developer blogs and Trailhead for: (1) release updates, retirements or security changes with an enforcement date in the next 6 months, (2) notable new features in the current or next release, (3) certification changes. List only items that are NOT already in this list:\n${known}\n\nFor each item give the exact date if Salesforce published one, who it affects, and the official link.`,
    OFFICIAL,
    signal,
  );
  const Out = z.object({
    deadlines: z.array(z.object({ title: z.string(), date: z.string().nullable(), dateNote: z.string().nullable(), kind: z.enum(deadlineKinds), roles: z.array(z.enum(roleIds as [string, ...string[]])), meaning: z.string(), action: z.string(), sources: z.array(Source) })),
    highlights: z.array(z.object({ title: z.string(), tag: z.string(), roles: z.array(z.enum(roleIds as [string, ...string[]])), body: z.string(), meaning: z.string(), sources: z.array(Source) })),
    certUpdates: z.array(z.object({ title: z.string(), date: z.string().nullable(), body: z.string(), meaning: z.string(), sources: z.array(Source) })),
  });
  const result = await write(
    Out,
    HOUSE,
    [
      "From the research notes below, write the new items for the site's Salesforce updates page. Use only facts and links from the notes. Leave a list empty when there's nothing new and well sourced. At most 4 items per list. Dates are yyyy-mm-dd, or null with a dateNote (e.g. \"Spring ’27\") when no date is fixed. Mark a source official only if it's on a Salesforce-run site. meaning: what it means for the reader's org in one or two sentences; action: what to do.",
      `Already on the page (don't repeat):\n${known}`,
      `Research notes:\n${notes}`,
    ].join("\n\n"),
    signal,
  );
  const out: { kind: Kind; input: ContentInput }[] = [];
  const clean = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null));
  for (const d of result.deadlines.slice(0, 4)) {
    const { title, ...meta } = d;
    const input = await accept("deadline", { title, meta: clean(meta) });
    if (input) out.push({ kind: "deadline", input });
  }
  for (const h of result.highlights.slice(0, 4)) {
    const { title, ...meta } = h;
    const input = await accept("highlight", { title, meta });
    if (input) out.push({ kind: "highlight", input });
  }
  for (const c of result.certUpdates.slice(0, 4)) {
    const { title, ...meta } = c;
    const input = await accept("cert-update", { title, meta: clean(meta) });
    if (input) out.push({ kind: "cert-update", input });
  }
  return out;
}
