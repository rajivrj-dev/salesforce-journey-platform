/**
 * Single source of truth for what exists on the site.
 * Each entry's body lives in an MDX file under src/content/<type>/<slug>.mdx.
 * To add content: add an entry here and create the matching MDX file from content-templates/.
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

export const modules: Module[] = [
  { slug: "crm-basics", level: "fundamentals", number: 1, title: "CRM Basics", summary: "Move a company's Leads and Opportunities from Excel into Salesforce." },
  { slug: "orgs-and-environments", level: "fundamentals", number: 2, title: "Orgs, Sandboxes and Deployments", summary: "Design GlobalMart's environment strategy after a sandbox refresh sent test orders to the real ERP." },
  { slug: "data-model", level: "admin", number: 3, title: "Data Model", summary: "Design an ERD for Customers, Orders and Products, and fix broken relationships." },
  { slug: "security", level: "admin", number: 4, title: "Security", summary: "\"I can't see this Account\": trace visibility from OWD to Apex managed sharing." },
  { slug: "automation", level: "admin", number: 5, title: "Automation", summary: "Flows and approvals, plus the loops and duplicates they cause in production." },
  { slug: "apex-fundamentals", level: "platform-developer-1", number: 8, title: "Apex Fundamentals", summary: "Types, collections, sharing keywords and governor limits, by fixing code that broke in a data load." },
  { slug: "apex-oop", level: "platform-developer-1", number: 9, title: "Object-Oriented Apex", summary: "Classes, interfaces and abstract classes, by making GlobalMart's checkout support a second payment gateway." },
  { slug: "soql-dml", level: "platform-developer-1", number: 10, title: "SOQL, SOSL and DML", summary: "Query across relationships, save data safely, and fix the queries that fail at scale." },
  { slug: "triggers", level: "platform-developer-1", number: 11, title: "Apex Triggers", summary: "Replace three conflicting Order triggers with one bulk-safe, recursion-proof handler." },
  { slug: "apex-testing", level: "platform-developer-1", number: 12, title: "Testing Apex", summary: "Unblock a release: factories, isolation, runAs and callout mocks." },
  { slug: "lwc-fundamentals", level: "platform-developer-1", number: 13, title: "Lightning Web Components", summary: "Build an Order Summary card with wired data, actions and component events." },
  { slug: "data-management", level: "admin", number: 6, title: "Data Management", summary: "Migrate 1.2 million customers without duplicates, using External Ids, upsert and duplicate rules." },
  { slug: "reports-dashboards", level: "admin", number: 7, title: "Reports and Dashboards", summary: "Build the Monday-morning sales dashboard, and make sure each director sees only their region." },
  { slug: "async-apex", level: "platform-developer-2", number: 14, title: "Asynchronous Apex", summary: "Recalculate loyalty tiers for 3.5 million customers every night with Batch, Queueable and Scheduled Apex." },
  { slug: "platform-events-cdc", level: "platform-developer-2", number: 15, title: "Platform Events, CDC and Integration Patterns", summary: "Announce an order once and let SAP, the warehouse and marketing all listen." },
  { slug: "large-data-volumes", level: "platform-developer-2", number: 16, title: "Large Data Volumes", summary: "Fix timeouts, locks and skew on an Order object with 30 million rows." },
  { slug: "erp-payment-integration", level: "platform-developer-2", number: 17, title: "ERP and Payment Integration", summary: "Connect GlobalMart's Salesforce org to its ERP and a payment gateway, and learn every way it breaks." },
  { slug: "architect-decision-making", level: "architect-thinking", number: 18, title: "Architect Decision-Making", summary: "Find the requirements behind the requirement, weigh trade-offs and record decisions that last." },
  { slug: "org-strategy-governance", level: "architect-thinking", number: 19, title: "Org Strategy and Governance", summary: "One org or two after GlobalMart buys Fresh2Door, and how to keep an org changeable for a decade." },
  { slug: "production-support", level: "war-rooms", number: 20, title: "Production Support Playbook", summary: "Run a Monday-morning Sev 1: triage, mitigate, read the logs, fix and learn." },
  { slug: "sales-cloud", level: "domain-architectures", number: 21, title: "Sales Cloud", summary: "Leads, opportunities, price books and forecasts for GlobalMart's franchise sales team." },
  { slug: "service-cloud", level: "domain-architectures", number: 22, title: "Service Cloud", summary: "Route 12,000 cases a day by skill and keep the 1-hour promise to Gold customers." },
  { slug: "experience-cloud", level: "domain-architectures", number: 23, title: "Experience Cloud", summary: "A franchisee portal and a public store locator, without leaking data to the internet." },
  { slug: "cpq-revenue", level: "domain-architectures", number: 24, title: "CPQ and Revenue", summary: "Bundles, price waterfalls, discount approvals and renewals for store fit-outs." },
  { slug: "agentforce", level: "domain-architectures", number: 25, title: "Agentforce", summary: "Design an AI agent that handles order status and returns, within limits it can't talk its way past." },
  { slug: "globalmart-discovery", level: "mock-project", number: 26, title: "GlobalMart: Discovery and Solution Design", summary: "Lead discovery, write the user stories and design Phase 1 end to end." },
  { slug: "globalmart-delivery", level: "mock-project", number: 27, title: "GlobalMart: Delivery and Go-Live", summary: "Test, rehearse the migration, run the cutover weekend and support the first month." },
];

export const errors: ErrorEntry[] = [
  { slug: "required-field-missing", code: "REQUIRED_FIELD_MISSING", category: "Data", summary: "A record was saved without a value in a required field." },
  { slug: "duplicates-detected", code: "DUPLICATES_DETECTED", category: "Data", summary: "A duplicate rule blocked the save." },
  { slug: "field-custom-validation-exception", code: "FIELD_CUSTOM_VALIDATION_EXCEPTION", category: "Data", summary: "A validation rule rejected the record." },
  { slug: "insufficient-access-or-readonly", code: "INSUFFICIENT_ACCESS_OR_READONLY", category: "Security", summary: "The user can't edit this record." },
  { slug: "insufficient-access-on-cross-reference-entity", code: "INSUFFICIENT_ACCESS_ON_CROSS_REFERENCE_ENTITY", category: "Security", summary: "The user can't access a record this one points to." },
  { slug: "cannot-insert-update-activate-entity", code: "CANNOT_INSERT_UPDATE_ACTIVATE_ENTITY", category: "Automation", summary: "A trigger or flow failed during the save." },
  { slug: "unable-to-lock-row", code: "UNABLE_TO_LOCK_ROW", category: "Locking", summary: "Two processes tried to update the same record at once." },
  { slug: "apex-cpu-time-limit-exceeded", code: "Apex CPU time limit exceeded", category: "Apex", summary: "The transaction used more than its CPU time limit." },
  { slug: "too-many-soql-queries-101", code: "Too many SOQL queries: 101", category: "Apex", summary: "A transaction ran more than 100 SOQL queries." },
  { slug: "mixed-dml-operation", code: "MIXED_DML_OPERATION", category: "Apex", summary: "Setup and non-setup objects were changed in the same transaction." },
  { slug: "callout-from-trigger", code: "Callout from triggers are currently not supported", category: "Integration", summary: "A trigger tried to call an external system in the middle of a save." },
  { slug: "uncommitted-work-pending", code: "You have uncommitted work pending", category: "Integration", summary: "Apex made a callout after changing data in the same transaction." },
  { slug: "unauthorized-endpoint", code: "Unauthorized endpoint", category: "Integration", summary: "Apex called a URL that Salesforce hasn't been told to trust." },
  { slug: "callout-read-timed-out", code: "System.CalloutException: Read timed out", category: "Integration", summary: "The external system took longer to answer than the callout timeout." },
  { slug: "callout-unauthorized-401", code: "401 Unauthorized (invalid or expired token)", category: "Integration", summary: "The external API rejected the access token Salesforce sent." },
  { slug: "list-has-no-rows", code: "List has no rows for assignment to SObject", category: "Apex", summary: "A query that must return one record returned none." },
];

export const warRooms: WarRoom[] = [
  { slug: "cant-create-opportunities", number: 1, title: "Users can't create Opportunities", summary: "Sales is blocked in the last week of the quarter. Find the cause." },
  { slug: "customers-charged-twice", number: 2, title: "Customers charged twice", summary: "Black Friday morning, and the payment gateway shows two charges for dozens of orders." },
  { slug: "sandbox-orders-in-production-erp", number: 3, title: "Test orders reached the production ERP", summary: "Finance finds orders for \"Test Customer 1\" in the real ERP the day after a sandbox refresh." },
  { slug: "products-stopped-syncing", number: 4, title: "Products stopped syncing to the ERP", summary: "A data load of 5,000 products succeeds in Salesforce, but none of them reach the ERP." },
];

export const decisions: Decision[] = [
  { slug: "approval-from-15-people", title: "Approval from 15 people", summary: "Approval Process, Flow or a custom UI: which would an architect choose?" },
  { slug: "sync-products-to-erp", title: "Sending product changes to the ERP", summary: "Trigger callout, Queueable, Platform Events, Change Data Capture or middleware?" },
  { slug: "where-to-store-integration-secrets", title: "Where to keep integration secrets", summary: "Custom metadata, custom settings or Named and External Credentials?" },
  { slug: "show-payment-transactions", title: "Showing payment transactions in Salesforce", summary: "External objects, a copied object, or a live lookup in a component?" },
];

/** Incident Library: real public production incidents and illustrative GlobalMart ones. Body: src/content/incidents/<slug>.mdx */
export const incidents: IncidentEntry[] = [
  { slug: "salesforce-na14-outage-2016", title: "The NA14 outage and five lost hours", org: "Salesforce", when: "2016", kind: "Real public event", category: "Platform outage", summary: "A database integrity failure forced a restore from backup and erased five hours of customer data." },
  { slug: "salesforce-permissions-incident-2019", title: "The script that gave everyone access", org: "Salesforce", when: "2019", kind: "Real public event", category: "Security", summary: "A database script granted broad data access in Pardot-linked orgs, and Salesforce cut off 100+ instances to contain it." },
  { slug: "salesforce-dns-outage-2021", title: "The emergency DNS change", org: "Salesforce", when: "2021", kind: "Real public event", category: "Deployment", summary: "A DNS change pushed globally through an emergency process locked customers out for about five hours." },
  { slug: "experience-cloud-guest-user-leaks-2023", title: "Public sites leaking private data", org: "Many Salesforce customers", when: "2023", kind: "Real public event", category: "Security", summary: "Misconfigured guest user access exposed Social Security and bank numbers on public Experience Cloud sites." },
  { slug: "unc6040-vishing-data-loader-2025", title: "The phone call that installed Data Loader", org: "Many Salesforce customers", when: "2025", kind: "Real public event", category: "Security", summary: "Attackers posing as IT support talked employees into authorising a malicious connected app, then exported data." },
  { slug: "salesloft-drift-oauth-token-theft-2025", title: "Stolen OAuth tokens from a trusted app", org: "Salesloft Drift customers", when: "2025", kind: "Real public event", category: "Security", summary: "Tokens stolen from a third-party chat app were used to export data from hundreds of Salesforce orgs and hunt for secrets." },
  { slug: "gainsight-connected-app-tokens-2025", title: "When Salesforce revoked a vendor's tokens", org: "Gainsight customers", when: "2025", kind: "Real public event", category: "Security", summary: "Unusual activity through a vendor's connected apps led Salesforce to revoke every token and pull the apps." },
  { slug: "heroku-outage-2025", title: "The update that cut off the network", org: "Heroku", when: "2025", kind: "Real public event", category: "Platform outage", summary: "An unplanned automatic OS update broke outbound networking, and the status tools went down with it." },
  { slug: "cloudflare-outage-2025", title: "The config file that doubled in size", org: "Cloudflare", when: "2025", kind: "Real public event", category: "Cloud and internet", summary: "A permissions change doubled a generated file past a hard limit, and code crashed instead of coping." },
  { slug: "aws-us-east-1-outage-2025", title: "A DNS race condition and a cascading recovery", org: "AWS", when: "2025", kind: "Real public event", category: "Cloud and internet", summary: "An empty DNS record took down DynamoDB in us-east-1, and every recovery step triggered the next failure." },
  { slug: "google-cloud-outage-2025", title: "A null pointer with no feature flag", org: "Google Cloud", when: "2025", kind: "Real public event", category: "Deployment", summary: "Unflagged new code crashed on blank fields replicated worldwide, and restarts overloaded the database." },
  { slug: "crowdstrike-channel-file-291-2024", title: "21 fields expected, 20 supplied", org: "CrowdStrike", when: "2024", kind: "Real public event", category: "Deployment", summary: "A content update that passed validation crashed more than 8 million Windows machines at once." },
  { slug: "knight-capital-deployment-2012", title: "$460 million in 45 minutes", org: "Knight Capital", when: "2012", kind: "Real public event", category: "Deployment", summary: "An incomplete deployment and a reused flag woke dead code that flooded the market with orders." },
  { slug: "globalmart-black-friday-cpu-storm", title: "Black Friday CPU storm", org: "GlobalMart (fictional)", when: "Illustrative", kind: "Illustrative", category: "Governor limits", summary: "A loyalty recalculation that scaled with order history hit CPU limits at peak, and retries made it worse." },
  { slug: "globalmart-sharing-recalculation-freeze", title: "The reorg that froze the org", org: "GlobalMart (fictional)", when: "Illustrative", kind: "Illustrative", category: "Large data", summary: "One role change triggered a sharing recalculation over 4.2 million records owned by an integration user." },
  { slug: "globalmart-retry-storm", title: "The retry storm after the ERP came back", org: "GlobalMart (fictional)", when: "Illustrative", kind: "Illustrative", category: "Integration", summary: "18,000 queued jobs retried in the same second, knocked the ERP over again and drained shared limits." },
];

export const scenarioSets: ScenarioSet[] = [
  { slug: "integration-beginner", difficulty: "Beginner", title: "Integration basics at GlobalMart", summary: "What connects to what, where credentials live and how to read an integration log." },
  { slug: "integration-intermediate", difficulty: "Intermediate", title: "Debugging GlobalMart's ERP and payment code", summary: "Read real Apex, LWC and test code and find what breaks in production." },
  { slug: "integration-expert", difficulty: "Expert", title: "Designing GlobalMart's integration architecture", summary: "Idempotency, reconciliation, sandbox safety, bidirectional sync and PCI scope." },
  { slug: "admin-beginner", difficulty: "Beginner", title: "Your first month as GlobalMart's admin", summary: "Visibility tickets, data model choices, flows, data loads and dashboards, as they really arrive." },
  { slug: "support-beginner", difficulty: "Beginner", title: "On the production support rota", summary: "Audit trail, debug logs, login history, limits and triage: the first tools of every support engineer." },
  { slug: "developer-intermediate", difficulty: "Intermediate", title: "Code review: GlobalMart's Apex and LWC", summary: "Review real-looking Apex, triggers, tests and components, and find what breaks in production." },
  { slug: "async-integration-intermediate", difficulty: "Intermediate", title: "Async jobs, events and callouts", summary: "Named Credentials, Queueables, batches, Platform Events, CDC and idempotent endpoints." },
  { slug: "architecture-expert", difficulty: "Expert", title: "Architecture decisions at GlobalMart's scale", summary: "Data skew, selectivity, archiving, portal sharing, event-driven design, delivery and org strategy." },
  { slug: "incidents-expert", difficulty: "Expert", title: "Incident command: triage from the evidence", summary: "Lock storms, suspended subscribers, expired certificates, data leaks and token theft." },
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

/** In-depth concept pages, linked from lessons with <DeepDive slug="..." />. Body: src/content/deep-dives/<slug>.mdx */
export const deepDives: DeepDiveEntry[] = [
  { slug: "choosing-async-apex", title: "Future, Queueable, Batch or Scheduled?", summary: "Pick the async tool by volume, trigger and failure handling, and know when async is wrong.", level: "platform-developer-2", module: "async-apex", minutes: 10, tags: ["Apex", "Async", "Integration"] },
  { slug: "batch-apex-and-scheduling", title: "Batch Apex and scheduling", summary: "Chunks, state, batch sizes and nightly schedules for millions of records.", level: "platform-developer-2", module: "async-apex", minutes: 9, tags: ["Apex", "Async", "Large Data"] },
  { slug: "platform-events-vs-cdc", title: "Platform Events or Change Data Capture?", summary: "Business announcements versus data change feeds, and the bugs from mixing them up.", level: "platform-developer-2", module: "platform-events-cdc", minutes: 8, tags: ["Events", "Integration"] },
  { slug: "integration-patterns", title: "Salesforce integration patterns", summary: "Request and reply, fire and forget, batch sync, call-in, UI update and virtualisation.", level: "platform-developer-2", module: "platform-events-cdc", minutes: 10, tags: ["Integration", "Architecture"] },
  { slug: "query-selectivity-and-indexes", title: "Query selectivity and indexes", summary: "Why queries that worked at 5,000 rows fail at 5 million, and how to keep them fast.", level: "platform-developer-2", module: "large-data-volumes", minutes: 9, tags: ["SOQL", "Large Data", "Performance"] },
  { slug: "data-skew", title: "Data skew", summary: "Account, ownership and lookup skew: the cause of lock errors and slow sharing.", level: "platform-developer-2", module: "large-data-volumes", minutes: 8, tags: ["Large Data", "Security", "Performance"] },
  { slug: "named-credentials-explained", title: "Named and External Credentials", summary: "Keep endpoints and secrets out of code, per org, with access by permission set.", level: "platform-developer-2", module: "erp-payment-integration", minutes: 8, tags: ["Integration", "Security"] },
  { slug: "idempotency-and-retries", title: "Idempotency, retries and reconciliation", summary: "Make retries safe so a timeout never charges a customer twice.", level: "platform-developer-2", module: "erp-payment-integration", minutes: 9, tags: ["Integration", "Architecture"] },
  { slug: "multi-tenancy-and-metadata", title: "Multi-tenancy and the metadata-driven platform", summary: "The two design ideas behind governor limits, releases and deployments.", level: "fundamentals", module: "crm-basics", minutes: 8, tags: ["Platform", "Architecture"] },
  { slug: "clicks-or-code", title: "Clicks or code?", summary: "When Flow and configuration win, when Apex wins, and how they work together.", level: "fundamentals", module: "crm-basics", minutes: 8, tags: ["Flow", "Apex", "Design"] },
  { slug: "sandbox-strategy", title: "Sandbox strategy", summary: "Which sandbox for which job, and the post-refresh checklist that prevents incidents.", level: "fundamentals", module: "orgs-and-environments", minutes: 9, tags: ["DevOps", "Environments"] },
  { slug: "deployment-options", title: "Change sets, DevOps Center or CI/CD?", summary: "How metadata moves to production, and how to choose for your team.", level: "fundamentals", module: "orgs-and-environments", minutes: 9, tags: ["DevOps", "Deployment"] },
  { slug: "lookup-vs-master-detail", title: "Lookup or master-detail?", summary: "Ownership, sharing, deletes and roll-ups: the relationship choice you live with for years.", level: "admin", module: "data-model", minutes: 10, tags: ["Data Model", "Security"] },
  { slug: "record-types-and-page-layouts", title: "Record types, page layouts and Dynamic Forms", summary: "One object, several processes, and why hiding a field is not security.", level: "admin", module: "data-model", minutes: 7, tags: ["Data Model", "UI"] },
  { slug: "sharing-model-layers", title: "The sharing model, layer by layer", summary: "Walk any 'I can't see this record' ticket from OWD to Apex sharing.", level: "admin", module: "security", minutes: 10, tags: ["Security", "Sharing"] },
  { slug: "profiles-vs-permission-sets", title: "Profiles, permission sets and groups", summary: "Why access lives in permission sets now, and how to design it cleanly.", level: "admin", module: "security", minutes: 7, tags: ["Security"] },
  { slug: "flow-types-explained", title: "Which type of Flow?", summary: "Before save, after save, screen, scheduled, autolaunched and event-triggered, and when each fits.", level: "admin", module: "automation", minutes: 9, tags: ["Flow", "Automation"] },
  { slug: "flow-bulkification-and-faults", title: "Bulk-safe flows and fault paths", summary: "Why flows fail on data loads, and how to handle errors like a developer.", level: "admin", module: "automation", minutes: 8, tags: ["Flow", "Automation", "Bulkification"] },
  { slug: "data-import-tools", title: "Import Wizard, Data Loader or ETL?", summary: "Choose by volume, frequency and who runs it, and plan a safe load.", level: "admin", module: "data-management", minutes: 7, tags: ["Data", "Migration"] },
  { slug: "duplicate-management", title: "Matching rules and duplicate rules", summary: "Catch duplicates without blocking integrations or losing inbound leads.", level: "admin", module: "data-management", minutes: 7, tags: ["Data", "Data Quality"] },
  { slug: "custom-report-types", title: "Report types and joins", summary: "Why reports miss records, and how to answer 'with' and 'without' questions.", level: "admin", module: "reports-dashboards", minutes: 6, tags: ["Reporting"] },
  { slug: "dashboard-running-user", title: "Dashboard running users", summary: "Specified user or dynamic: who sees what, and the most common reporting data leak.", level: "admin", module: "reports-dashboards", minutes: 6, tags: ["Reporting", "Security"] },
  {
    slug: "apex-oop-abstract-vs-interface",
    title: "Abstract class or interface in Apex?",
    summary: "Why both exist, when each is the right tool, and when neither is.",
    level: "platform-developer-1",
    module: "apex-oop",
    minutes: 12,
    tags: ["Apex", "OOP", "Design"],
  },
  { slug: "apex-static-vs-instance", title: "Static or instance in Apex?", summary: "What static really means in a multi-tenant transaction, and the recursion bug it causes.", level: "platform-developer-1", module: "apex-oop", minutes: 9, tags: ["Apex", "OOP", "Triggers"] },
  { slug: "apex-separation-of-concerns", title: "Service, Domain and Selector layers", summary: "How large orgs split Apex by responsibility, and when that is overkill.", level: "platform-developer-1", module: "apex-oop", minutes: 11, tags: ["Apex", "Design", "Architecture"] },
  { slug: "apex-collections-list-set-map", title: "List, Set or Map?", summary: "The collection behind every bulk-safe Apex pattern, and the traps in each.", level: "platform-developer-1", module: "apex-fundamentals", minutes: 9, tags: ["Apex", "Bulkification"] },
  { slug: "apex-sharing-keywords", title: "with sharing, without sharing, inherited sharing", summary: "What each keyword really switches on or off, and the security holes they create.", level: "platform-developer-1", module: "apex-fundamentals", minutes: 9, tags: ["Apex", "Security"] },
  { slug: "governor-limits-and-bulkification", title: "Governor limits and bulkification", summary: "Why the limits exist, which ones bite first, and the patterns that keep you inside them.", level: "platform-developer-1", module: "apex-fundamentals", minutes: 11, tags: ["Apex", "Bulkification", "Performance"] },
  { slug: "soql-relationship-queries", title: "SOQL relationship queries", summary: "Child-to-parent, parent-to-child, semi-joins and anti-joins, and when each fits.", level: "platform-developer-1", module: "soql-dml", minutes: 9, tags: ["SOQL", "Data Model"] },
  { slug: "dml-vs-database-methods", title: "DML statements or Database methods?", summary: "All-or-nothing versus partial success, savepoints and upsert by External Id.", level: "platform-developer-1", module: "soql-dml", minutes: 8, tags: ["Apex", "DML", "Integration"] },
  { slug: "trigger-order-of-execution", title: "The save order of execution", summary: "Every step between Save and commit, and the bugs that hide between them.", level: "platform-developer-1", module: "triggers", minutes: 12, tags: ["Triggers", "Automation", "Flow"] },
  { slug: "trigger-handler-pattern", title: "The trigger handler pattern", summary: "One trigger per object, bypass switches and recursion control that survives bulk loads.", level: "platform-developer-1", module: "triggers", minutes: 10, tags: ["Triggers", "Apex", "Design"] },
  { slug: "apex-test-data-and-isolation", title: "Test data, isolation and @TestSetup", summary: "Why tests can't see org data, and how factories keep 80 test classes healthy.", level: "platform-developer-1", module: "apex-testing", minutes: 9, tags: ["Testing", "Apex"] },
  { slug: "apex-mocking-callouts", title: "Mocking callouts and dependencies", summary: "HttpCalloutMock, StubProvider and testing the failures that happen in production.", level: "platform-developer-1", module: "apex-testing", minutes: 10, tags: ["Testing", "Integration", "Apex"] },
  { slug: "lwc-wire-vs-imperative", title: "@wire or imperative Apex?", summary: "Subscriptions versus calls: stale data, refreshApex and when each is right.", level: "platform-developer-1", module: "lwc-fundamentals", minutes: 9, tags: ["LWC", "JavaScript"] },
  { slug: "lwc-component-communication", title: "How LWC components talk", summary: "Properties down, events up, Lightning Message Service across.", level: "platform-developer-1", module: "lwc-fundamentals", minutes: 8, tags: ["LWC", "JavaScript", "Design"] },
  { slug: "non-functional-requirements", title: "Non-functional requirements", summary: "The 'how well' questions that decide a Salesforce design more than the feature list.", level: "architect-thinking", module: "architect-decision-making", minutes: 8, tags: ["Architecture", "Design"] },
  { slug: "architecture-decision-records", title: "Architecture Decision Records", summary: "One page per big decision: context, options, choice and consequences.", level: "architect-thinking", module: "architect-decision-making", minutes: 7, tags: ["Architecture", "Governance"] },
  { slug: "build-vs-buy", title: "Configure, build, buy or integrate?", summary: "Work down the ladder before writing code, and compare total cost of ownership.", level: "architect-thinking", module: "architect-decision-making", minutes: 8, tags: ["Architecture", "Design"] },
  { slug: "single-org-vs-multi-org", title: "Single org or multi-org?", summary: "Customer overlap, process similarity, isolation and governance decide it.", level: "architect-thinking", module: "org-strategy-governance", minutes: 8, tags: ["Architecture", "Governance"] },
  { slug: "reading-debug-logs", title: "Reading debug logs", summary: "Trace flags, log levels and the ten lines to search for in any failure.", level: "war-rooms", module: "production-support", minutes: 9, tags: ["Debugging", "Apex", "Support"] },
  { slug: "incident-response-process", title: "Running an incident", summary: "Roles, mitigation options and blameless post-incident reviews.", level: "war-rooms", module: "production-support", minutes: 8, tags: ["Support", "Governance"] },
  { slug: "lead-to-cash", title: "Lead to cash", summary: "From campaign to collected payment across Salesforce and the ERP, and where hand-offs break.", level: "domain-architectures", module: "sales-cloud", minutes: 8, tags: ["Sales Cloud", "Integration"] },
  { slug: "omni-channel-routing", title: "Omni-Channel routing", summary: "Push work to the right agent by capacity, priority and skills.", level: "domain-architectures", module: "service-cloud", minutes: 8, tags: ["Service Cloud"] },
  { slug: "experience-cloud-security", title: "Experience Cloud sharing and guest security", summary: "External OWD, sharing sets, partner roles and safe guest access.", level: "domain-architectures", module: "experience-cloud", minutes: 9, tags: ["Experience Cloud", "Security", "Sharing"] },
  { slug: "cpq-price-waterfall", title: "The price waterfall", summary: "From list price to net price, step by step, and approving on the right measure.", level: "domain-architectures", module: "cpq-revenue", minutes: 7, tags: ["CPQ", "Sales Cloud"] },
  { slug: "agentforce-topics-and-actions", title: "Agentforce topics, instructions and actions", summary: "Structure an agent so it picks the right job and can't exceed its limits.", level: "domain-architectures", module: "agentforce", minutes: 10, tags: ["Agentforce", "AI", "Apex"] },
  { slug: "user-stories-and-acceptance-criteria", title: "User stories and acceptance criteria", summary: "Turn vague needs into testable stories that survive UAT.", level: "mock-project", module: "globalmart-discovery", minutes: 7, tags: ["Delivery", "Requirements"] },
  { slug: "go-live-cutover-plan", title: "The go-live cutover plan", summary: "Runbooks, go/no-go checkpoints and rollback for the go-live weekend.", level: "mock-project", module: "globalmart-delivery", minutes: 8, tags: ["Delivery", "Data", "DevOps"] },
];

export const deepDivesForModule = (slug: string) => deepDives.filter((d) => d.module === slug);

export const getLevel = (slug: string) => levels.find((l) => l.slug === slug);
export const modulesForLevel = (slug: string) => modules.filter((m) => m.level === slug);
