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

export type Decision = {
  slug: string;
  title: string;
  summary: string;
};

export const levels: Level[] = [
  { number: 0, slug: "fundamentals", title: "Salesforce Fundamentals", summary: "CRM basics, multi-tenancy and the metadata-driven platform.", status: "available" },
  { number: 1, slug: "admin", title: "Salesforce Admin", summary: "Data model, security and automation, taught through real production issues.", status: "available" },
  { number: 2, slug: "platform-developer-1", title: "Platform Developer 1", summary: "Apex, triggers, SOQL, governor limits and test classes.", status: "coming-soon" },
  { number: 3, slug: "platform-developer-2", title: "Platform Developer 2 and Integration", summary: "Async Apex, large data volumes, REST, Platform Events and CDC.", status: "available" },
  { number: 4, slug: "architect-thinking", title: "Architect Thinking", summary: "Stop asking how to build it. Start asking whether you should.", status: "coming-soon" },
  { number: 5, slug: "war-rooms", title: "Production War Rooms", summary: "Diagnose real incidents from screenshots, logs and metadata.", status: "coming-soon" },
  { number: 6, slug: "domain-architectures", title: "Domain Architectures", summary: "Sales, Service, Experience Cloud, CPQ and Agentforce.", status: "coming-soon" },
  { number: 7, slug: "mock-project", title: "Mock Project Universe", summary: "Build an enterprise org for GlobalMart, one module at a time.", status: "coming-soon" },
];

export const modules: Module[] = [
  { slug: "crm-basics", level: "fundamentals", number: 1, title: "CRM Basics", summary: "Move a company's Leads and Opportunities from Excel into Salesforce." },
  { slug: "data-model", level: "admin", number: 2, title: "Data Model", summary: "Design an ERD for Customers, Orders and Products, and fix broken relationships." },
  { slug: "security", level: "admin", number: 3, title: "Security", summary: "\"I can't see this Account\": trace visibility from OWD to Apex managed sharing." },
  { slug: "automation", level: "admin", number: 4, title: "Automation", summary: "Flows and approvals, plus the loops and duplicates they cause in production." },
  { slug: "apex-fundamentals", level: "platform-developer-1", number: 6, title: "Apex Fundamentals", summary: "Types, collections, sharing keywords and governor limits, by fixing code that broke in a data load." },
  { slug: "apex-oop", level: "platform-developer-1", number: 7, title: "Object-Oriented Apex", summary: "Classes, interfaces and abstract classes, by making GlobalMart's checkout support a second payment gateway." },
  { slug: "erp-payment-integration", level: "platform-developer-2", number: 5, title: "ERP and Payment Integration", summary: "Connect GlobalMart's Salesforce org to its ERP and a payment gateway, and learn every way it breaks." },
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

export const scenarioSets: ScenarioSet[] = [
  { slug: "integration-beginner", difficulty: "Beginner", title: "Integration basics at GlobalMart", summary: "What connects to what, where credentials live and how to read an integration log." },
  { slug: "integration-intermediate", difficulty: "Intermediate", title: "Debugging GlobalMart's ERP and payment code", summary: "Read real Apex, LWC and test code and find what breaks in production." },
  { slug: "integration-expert", difficulty: "Expert", title: "Designing GlobalMart's integration architecture", summary: "Idempotency, reconciliation, sandbox safety, bidirectional sync and PCI scope." },
];

/** In-depth concept pages, linked from lessons with <DeepDive slug="..." />. Body: src/content/deep-dives/<slug>.mdx */
export const deepDives: DeepDiveEntry[] = [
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
];

export const deepDivesForModule = (slug: string) => deepDives.filter((d) => d.module === slug);

export const getLevel = (slug: string) => levels.find((l) => l.slug === slug);
export const modulesForLevel = (slug: string) => modules.filter((m) => m.level === slug);
