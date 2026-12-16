/**
 * Curated Salesforce updates for /updates, with "what this means for you" notes per role.
 * The live feeds refresh on their own; this file is the hand-checked part. Review it each release
 * (three times a year) and whenever Setup > Release Updates shows a new enforcement date.
 */

export type Role = "admin" | "developer" | "architect" | "support";

export const roles: { id: Role; label: string; level: string }[] = [
  { id: "admin", label: "Admin", level: "Level 1" },
  { id: "developer", label: "Developer", level: "Levels 2–3" },
  { id: "architect", label: "Architect", level: "Levels 4–6" },
  { id: "support", label: "Production support", level: "Level 5" },
];

export type Source = { label: string; url: string; official?: boolean };

export const curatedAsOf = "2026-12-16";

export const release = {
  name: "Spring ’27",
  summary:
    "The next major release. It reaches orgs in three waves; your instance’s date is on the Salesforce Trust maintenance calendar.",
  milestones: [
    { date: "2026-12-17", label: "Pre-release Developer Edition sign-ups open" },
    { date: "2026-12-21", label: "Release notes published in Salesforce Help" },
    { date: "2027-01-07", label: "Last chance to refresh sandboxes for preview (before 6 p.m. PT)" },
    { date: "2027-01-08", label: "Sandbox preview begins" },
    { date: "2027-01-15", label: "Production wave 1" },
    { date: "2027-02-05", label: "Production wave 2" },
    { date: "2027-02-20", label: "Production wave 3" },
  ],
  sources: [
    { label: "Salesforce Admins: Admin Release Countdown, Spring ’27", url: "https://admin.salesforce.com/blog/2026/admin-release-countdown-get-ready-for-spring-27", official: true },
    { label: "Salesforce Trust: maintenance calendar", url: "https://status.salesforce.com/", official: true },
  ] as Source[],
};

export type Deadline = {
  /** yyyy-mm-dd. Omitted when Salesforce has not fixed a date yet. */
  date?: string;
  dateNote?: string;
  title: string;
  kind: "Retirement" | "Enforced update" | "Security change";
  roles: Role[];
  meaning: string;
  action: string;
  sources: Source[];
};

const architectBlog: Source = {
  label: "Salesforce: Winter ’27 architect highlights",
  url: "https://www.salesforce.com/blog/winter-27-release-architect-highlights/",
  official: true,
};
const ben: Source = {
  label: "Salesforce Ben: Spring ’27, what to expect",
  url: "https://www.salesforceben.com/salesforce-spring-27-release-what-to-expect-and-how-to-prepare-part-1/",
};
const cloudsheer: Source = {
  label: "Cloudsheer: Spring ’27 release updates checklist",
  url: "https://www.cloudsheer.com/blog/salesforce-spring-27-release-updates",
};
const releaseUpdates: Source = {
  label: "Salesforce Help: Release Updates",
  url: "https://help.salesforce.com/s/articleView?id=release-notes.rn_ru.htm&language=en_US&release=262&type=5",
  official: true,
};

export const deadlines: Deadline[] = [
  {
    date: "2026-11-04",
    title: "Refresh tokens expire after 30 days of inactivity",
    kind: "Security change",
    roles: ["developer", "architect", "support"],
    meaning: "An integration user that goes quiet for a month has to re-authorise. Month-end or quarterly jobs are the usual victims.",
    action: "List integrations that run less often than every 30 days and plan a keep-alive or a JWT/client-credentials flow.",
    sources: [architectBlog],
  },
  {
    date: "2026-11-30",
    title: "OAuth 2.0 device flow limited to local External Client Apps",
    kind: "Enforced update",
    roles: ["developer", "architect", "support"],
    meaning: "CLI tools and devices that sign in with the device flow through a classic Connected App stop working.",
    action: "Move device-flow logins to a local External Client App.",
    sources: [architectBlog, ben],
  },
  {
    date: "2026-12-01",
    title: "SOAP login() needs the “Use Any API Auth” permission",
    kind: "Enforced update",
    roles: ["admin", "developer", "support"],
    meaning: "Older integrations and data loaders that call SOAP login() fail with an auth error for users without the permission.",
    action: "Assign the permission to those users now, and plan the move to OAuth.",
    sources: [ben, cloudsheer],
  },
  {
    date: "2026-12-01",
    title: "Email Domain Allowlist no longer covers email verification exceptions",
    kind: "Enforced update",
    roles: ["admin"],
    meaning: "Users you excused from email verification through the allowlist are prompted again.",
    action: "Use Authorized Email Domains instead.",
    sources: [ben, cloudsheer],
  },
  {
    date: "2027-01-15",
    dateNote: "With Spring ’27 (your wave may be later)",
    title: "Salesforce to Salesforce (S2S) is retired",
    kind: "Retirement",
    roles: ["admin", "architect", "support"],
    meaning: "Record sharing between orgs through S2S stops. Anything built on PartnerNetworkConnection breaks.",
    action: "Check whether S2S is on, pick a replacement (for example MuleSoft or Data Cloud One), export connection history and test in a sandbox.",
    sources: [architectBlog, cloudsheer],
  },
  {
    date: "2027-01-15",
    dateNote: "With Spring ’27 (your wave may be later)",
    title: "Salesforce Connect cross-org adapter drops legacy OAuth and password auth",
    kind: "Retirement",
    roles: ["admin", "architect"],
    meaning: "External objects that read another Salesforce org with legacy auth stop returning data.",
    action: "Move those connections to named credentials.",
    sources: [architectBlog, ben],
  },
  {
    date: "2027-01-15",
    dateNote: "With Spring ’27 (your wave may be later)",
    title: "Non-public fields removed from custom object data in Aura action responses",
    kind: "Enforced update",
    roles: ["developer"],
    meaning: "Aura components that quietly relied on non-public fields in server responses get undefined values.",
    action: "Test custom Aura components in the preview sandbox and return what you need explicitly.",
    sources: [ben, releaseUpdates],
  },
  {
    date: "2027-02-20",
    title: "OAuth username-password, user-agent and hybrid user-agent flows retire",
    kind: "Retirement",
    roles: ["developer", "architect", "support"],
    meaning: "Integrations that log in with a username and password through a Connected App stop authenticating. Expect a wave of INVALID_GRANT-style incidents in orgs that don’t prepare.",
    action: "Move server-to-server integrations to JWT bearer or client credentials before the date.",
    sources: [architectBlog, ben],
  },
  {
    title: "Sharing recalculation becomes asynchronous",
    kind: "Enforced update",
    roles: ["developer", "architect"],
    meaning: "Code or tests that change ownership or sharing rules and then immediately check access may see the old access for a moment.",
    action: "Find Apex tests and flows that assert access straight after a sharing change.",
    sources: [cloudsheer, releaseUpdates],
  },
  {
    title: "Platform event triggers roll back on unhandled exceptions",
    kind: "Enforced update",
    roles: ["developer", "support"],
    meaning: "Partial work done before an unhandled exception in a platform event trigger is no longer kept.",
    action: "Review platform event triggers for try/catch and retry handling (EventBus.RetryableException).",
    sources: [cloudsheer, releaseUpdates],
  },
  {
    dateNote: "Summer ’27 (exact date not announced)",
    title: "Connected Apps support ends; External Client Apps replace them",
    kind: "Retirement",
    roles: ["admin", "developer", "architect"],
    meaning: "New integrations should be built on External Client Apps. Existing Connected Apps need a migration plan.",
    action: "Inventory Connected Apps and start with the ones that use flows already being retired.",
    sources: [architectBlog],
  },
];

export type Highlight = { title: string; tag: string; roles: Role[]; body: string; meaning: string; sources: Source[] };

export const highlights: Highlight[] = [
  {
    title: "Multi-Agent Orchestration is generally available",
    tag: "Agentforce",
    roles: ["architect", "developer"],
    body: "Compose specialist agents that hand off and escalate to each other across channels. GA since August 2026.",
    meaning: "Agent design is now a solution-architecture topic: which agent owns which job, and where a human takes over.",
    sources: [architectBlog],
  },
  {
    title: "API Catalog controls which MCP servers and APIs agents can call",
    tag: "Agentforce",
    roles: ["architect", "admin"],
    body: "A single place to govern the tools and APIs agents are allowed to use.",
    meaning: "Treat agent tool access like integration user access: least privilege, reviewed and logged.",
    sources: [architectBlog],
  },
  {
    title: "Security Center watches MCP servers (beta)",
    tag: "Security",
    roles: ["architect", "support"],
    body: "Tracks configured MCP servers with risk scores and configuration changes. Security Mesh brings external security data into Security Center.",
    meaning: "AI tooling now shows up in security reviews and incident timelines.",
    sources: [architectBlog],
  },
  {
    title: "Scale Center sends org-health alerts to Slack",
    tag: "Operations",
    roles: ["support", "architect"],
    body: "Alerts and root-cause analysis for performance problems, depending on edition and support plan.",
    meaning: "Production support teams can hear about row locks and slow queries before users raise a case.",
    sources: [architectBlog],
  },
  {
    title: "Data 360 resolves parent-child hierarchies for agent grounding",
    tag: "Data 360",
    roles: ["architect"],
    body: "Agents can be grounded on related-record hierarchies, including zero-copy data from Snowflake, Databricks and BigQuery.",
    meaning: "Data model decisions (what’s a parent, what’s zero-copy) now directly shape agent answers.",
    sources: [architectBlog],
  },
];

export type CertUpdate = { title: string; date?: string; body: string; meaning: string; sources: Source[] };

export const certUpdates: CertUpdate[] = [
  {
    title: "New: Salesforce Certified AIforce Foundations",
    date: "2026-12-21",
    body: "Announced 1 December 2026; exams from 21 December. 40 scored questions, 70 minutes, 65% to pass. Sections: AIforce and Headless Toolkit 34%, AI Skills 23%, Slack 22%, Agentforce Coworker 21%. A $39 introductory price applies if you register by 31 March 2027 and sit the exam by 30 April 2027.",
    meaning: "A cheap, entry-level AI credential. Worth taking after Level 1 if you want an AI badge on your profile early.",
    sources: [
      { label: "Salesforce Time: AIforce Foundations announced", url: "https://salesforcetime.com/2026/12/01/salesforce-announces-a-new-certification-aiforce-foundations/" },
      { label: "Trailhead Academy", url: "https://trailheadacademy.salesforce.com/", official: true },
    ],
  },
  {
    title: "2026 certification renames and retirements",
    body: "Reports list 16 renamed and 24 retired credentials in 2026, including B2B Solution Architect, CPQ Administrator and several Marketing Cloud and MuleSoft exams. Holders keep their credentials; retired exams simply stop being offered.",
    meaning: "Check an exam is still offered on Trailhead Academy before you plan your next one. The core path on this site (Admin, Platform Developer I and II, Architect) is unaffected.",
    sources: [
      { label: "SF Learners Hub: 2026 renames and retirements", url: "https://sflearnershub.com/blog/salesforce-certification-changes-2026-major-renames-retirements-and-what-every-trailblazer-needs-to-know" },
      { label: "Trailhead Academy", url: "https://trailheadacademy.salesforce.com/", official: true },
    ],
  },
];
