/**
 * What exists on the site. Incidents and errors live in the database (see src/lib/content-store.ts);
 * only their types are here.
 * Lessons (modules), deep dives, war rooms, decisions and scenario sets live in the database too
 * (content_entry, added and edited on /admin/content, read through src/lib/catalog.ts); their seed
 * is src/content/seed/lessons.json. Only their types are here.
 */

export type LevelStatus = "available" | "coming-soon";

export type Level = {
  number: number;
  slug: string;
  title: string;
  summary: string;
  status: LevelStatus;
};

export type Module = {
  slug: string;
  level: string; // Level slug
  number: number;
  title: string;
  summary: string;
};

export type ErrorEntry = {
  slug: string;
  code: string;
  summary: string;
  category: "Data" | "Security" | "Automation" | "Apex" | "Locking" | "Integration";
};

export type WarRoom = {
  slug: string;
  number: number;
  title: string;
  summary: string;
};

export type Difficulty = "Beginner" | "Intermediate" | "Expert";

export type ScenarioSet = {
  slug: string;
  difficulty: Difficulty;
  title: string;
  summary: string;
};

export type DeepDiveEntry = {
  slug: string;
  title: string;
  summary: string;
  level: string; // Level slug
  module: string; // Module slug the deep dive belongs to
  minutes: number;
  tags: string[];
};

export type IncidentEntry = {
  slug: string;
  title: string;
  /** Who it happened to, e.g. "Salesforce", "Cloudflare" or "GlobalMart (fictional)". */
  org: string;
  /** Year it happened, or "Illustrative". */
  when: string;
  kind: "Real public event" | "Illustrative";
  category: "Platform outage" | "Security" | "Cloud and internet" | "Deployment" | "Governor limits" | "Large data" | "Integration";
  summary: string;
};

export type LabTrack = "foundation" | "ai-flaw" | "agent-guardrail";

/** A Scenario Lab. The body (with the answers) is server-only: src/content/labs/<slug>.ts via src/lib/lab-bank.ts. */
export type LabEntry = {
  /** Stored in lab attempts and completions: never rename or reuse. */
  slug: string;
  track: LabTrack;
  level: string; // Level slug
  title: string;
  summary: string;
  minutes: number;
};

export type Decision = {
  slug: string;
  title: string;
  summary: string;
};

export const levels: Level[] = [
  { number: 0, slug: "fundamentals", title: "Salesforce Fundamentals", summary: "CRM basics, multi-tenancy and the metadata-driven platform.", status: "available" },
  { number: 1, slug: "admin", title: "Salesforce Admin", summary: "Data model, security and automation, taught through real production issues.", status: "available" },
  { number: 2, slug: "platform-developer-1", title: "Platform Developer 1", summary: "Apex, triggers, SOQL, governor limits and test classes.", status: "available" },
  { number: 3, slug: "platform-developer-2", title: "Platform Developer 2 and Integration", summary: "Async Apex, large data volumes, REST, Platform Events and CDC.", status: "available" },
  { number: 4, slug: "architect-thinking", title: "Architect Thinking", summary: "Stop asking how to build it. Start asking whether you should.", status: "available" },
  { number: 5, slug: "war-rooms", title: "Production War Rooms", summary: "Diagnose real incidents from screenshots, logs and metadata.", status: "available" },
  { number: 6, slug: "domain-architectures", title: "Domain Architectures", summary: "Sales, Service, Experience Cloud, CPQ and Agentforce.", status: "available" },
  { number: 7, slug: "mock-project", title: "Mock Project Universe", summary: "Build an enterprise org for GlobalMart, one module at a time.", status: "available" },
];





export const labTracks: { id: LabTrack; title: string; ranks: string; summary: string }[] = [
  {
    id: "foundation",
    title: "From-scratch foundations",
    ranks: "Trainee to Developer",
    summary: "Plain-language context and a step-by-step mental model, then a real org task. Learn why the rule exists before you need it.",
  },
  {
    id: "ai-flaw",
    title: "Spot the AI build flaw",
    ranks: "Senior Developer to Solution Architect",
    summary: "Fast-generated Apex, Flows, integrations and access rules that look clean, until bulk loads, real users or a slow endpoint arrive.",
  },
  {
    id: "agent-guardrail",
    title: "Agent guardrails and governance",
    ranks: "On-call to Principal Architect",
    summary: "AI agents acting on org data: over-broad access, risky autonomous actions, missing approvals, fallbacks and observability.",
  },
];

export const labs: LabEntry[] = [
  { slug: "model-globalmart-customers", track: "foundation", level: "fundamentals", title: "Where should a customer live?", summary: "GlobalMart's B2B buyers are stored in one custom object with Contact 1, 2 and 3 fields. Choose the data model.", minutes: 8 },
  { slug: "sandbox-refresh-real-emails", track: "foundation", level: "fundamentals", title: "Test emails reached real customers", summary: "A Full sandbox refresh, one switched setting and 2,300 real customers emailed. Learn what a sandbox copies.", minutes: 8 },
  { slug: "renewal-opportunity-automation", track: "foundation", level: "fundamentals", title: "Create the renewal automatically", summary: "Sales wants a renewal Opportunity when a contract is won. Choose the right automation tool from scratch.", minutes: 8 },
  { slug: "share-strategic-accounts", track: "foundation", level: "admin", title: "Let West see the strategic accounts", summary: "A manager wants the West team to see East's strategic accounts. Choose how to open access without opening everything.", minutes: 10 },
  { slug: "invoice-lines-relationship", track: "foundation", level: "admin", title: "Connect invoices to their lines", summary: "Totals, cascade delete and shared access. Choose between lookup and master-detail.", minutes: 8 },
  { slug: "regional-dashboard-running-user", track: "foundation", level: "admin", title: "Every director sees every region", summary: "Sharing is Private, the report is right, but the dashboard leaks. Find out whose eyes it uses.", minutes: 8 },
  { slug: "after-trigger-read-only", track: "foundation", level: "platform-developer-1", title: "Record is read-only", summary: "Your first trigger sets a field and production throws FinalException. Learn before and after triggers from scratch.", minutes: 10 },
  { slug: "soql-inside-loop", track: "foundation", level: "platform-developer-1", title: "Too many SOQL queries: 101", summary: "Your first trigger works for one Order and fails for 450. Learn bulkification from scratch.", minutes: 10 },
  { slug: "coverage-without-asserts", track: "foundation", level: "platform-developer-1", title: "94% coverage, wrong discounts", summary: "Every test passes and Gold customers get the wrong discount. Learn what a real test checks.", minutes: 10 },
  { slug: "ai-contact-region-trigger", track: "ai-flaw", level: "platform-developer-2", title: "The tidy trigger that met Data Loader", summary: "An AI-generated trigger passes every test with one record. Find what breaks on the Monday data load.", minutes: 10 },
  { slug: "ai-erp-flow-retry", track: "ai-flaw", level: "platform-developer-2", title: "The Flow that retries orders into the ERP", summary: "A generated Flow sends paid orders to the ERP and retries on failure. Find what happens on a slow afternoon.", minutes: 12 },
  { slug: "ai-open-orders-query", track: "ai-flaw", level: "platform-developer-2", title: "The query that met 31 million orders", summary: "An AI-written trigger helper works in the sandbox and fails in production. Find why it can't use an index.", minutes: 12 },
  { slug: "ai-payment-history-controller", track: "ai-flaw", level: "architect-thinking", title: "The payment history component", summary: "A generated Apex controller powers a portal component. It works in the demo. Find who else can read the data.", minutes: 12 },
  { slug: "ai-hardcoded-api-key", track: "ai-flaw", level: "architect-thinking", title: "The API key in the generated class", summary: "Generated callout code works and holds a live key already in Git. Decide what must happen before it ships.", minutes: 10 },
  { slug: "ai-tests-agree-with-code", track: "ai-flaw", level: "architect-thinking", title: "Tests that agreed with the bug", summary: "AI wrote the callout and its tests. 98% coverage, and 312 rejected customers approved. Find the real root cause.", minutes: 12 },
  { slug: "agent-refund-overreach", track: "agent-guardrail", level: "war-rooms", title: "The agent refunded the wrong customer", summary: "A service agent issued a refund on someone else's order. Read the trace and find the missing guardrail.", minutes: 12 },
  { slug: "agent-email-prompt-injection", track: "agent-guardrail", level: "war-rooms", title: "The email that told the agent what to do", summary: "A customer email talked the agent into a $500 credit. Find the guardrail that belongs in code.", minutes: 12 },
  { slug: "agent-retry-loop-cost", track: "agent-guardrail", level: "war-rooms", title: "Slow chats and a six-times bill", summary: "Nothing was deployed, yet the order agent loops and costs soar. Read the trace and fix the contract.", minutes: 12 },
  { slug: "agent-account-summary-access", track: "agent-guardrail", level: "domain-architectures", title: "Whose access should the sales agent use?", summary: "A team wants an employee agent to summarise accounts with View All Data. Choose the access design.", minutes: 12 },
  { slug: "agent-stale-policy-grounding", track: "agent-guardrail", level: "domain-architectures", title: "The agent still quotes the old policy", summary: "Returns dropped to 30 days, the agent still says 60. Fix what it's grounded on.", minutes: 10 },
  { slug: "agent-handoff-lost-context", track: "agent-guardrail", level: "domain-architectures", title: "Explain it all again to a human", summary: "Handoffs work, CSAT doesn't. Design a handoff that keeps identity and context.", minutes: 10 },
  { slug: "agent-silent-escalation-postmortem", track: "agent-guardrail", level: "mock-project", title: "The agent that stopped escalating", summary: "After a prompt change, escalations hit zero, CSAT fell and cost tripled. Lead the post-mortem.", minutes: 15 },
  { slug: "agent-launch-test-gate", track: "agent-guardrail", level: "mock-project", title: "Set the agent's go-live gate", summary: "Three polite testers and a Monday launch. Set the test and rollout plan for GlobalMart's agent.", minutes: 15 },
  { slug: "agent-latency-cost-budget", track: "agent-guardrail", level: "mock-project", title: "Under 4 seconds and on budget", summary: "The order agent is slow and costs three times the plan. Choose the design change that fixes both.", minutes: 12 },
];

export const labsForLevel = (slug: string) => labs.filter((l) => l.level === slug);



export const getLevel = (slug: string) => levels.find((l) => l.slug === slug);
