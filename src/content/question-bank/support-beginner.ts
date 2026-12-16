import type { Question, QuestionChoice } from "./types";

const ok = (label: string, explanation: string): QuestionChoice => ({ label, correct: true, explanation });
const no = (label: string, explanation: string): QuestionChoice => ({ label, correct: false, explanation });

/** Beginner: first weeks on GlobalMart's production support rota. Logs, audit trail, limits, triage. */
export const questions: Question[] = [
  {
    id: "ops-beg-001",
    difficulty: "Beginner",
    level: "fundamentals",
    topics: ["Production Support"],
    title: "It worked yesterday",
    scenario:
      "At 9:00 on Monday, sales reps report that saving an Opportunity now fails with \"Next Step is required\". Nobody on the support team changed anything, and no deployment was scheduled over the weekend.",
    prompt: "Where do you look first?",
    choices: [
      no("The debug logs of a rep who saw the error", "Useful later, but it shows what happened in one save, not what changed in the org."),
      ok("Setup Audit Trail, for changes since Friday", "Right. The Audit Trail lists who changed which setting and when. A new validation rule or required field from a well-meaning admin is the usual answer."),
      no("Salesforce Trust, to check for a platform incident", "Worth a glance for slowness or outages, but a new required-field message is almost always a change in your own org."),
      no("The Opportunity object's field history tracking", "Field history tracks changes to records, not to configuration."),
    ],
    takeaway: "\"Nothing changed\" is a hypothesis. The Setup Audit Trail is the evidence.",
  },
  {
    id: "ops-beg-002",
    difficulty: "Beginner",
    level: "fundamentals",
    topics: ["Production Support"],
    title: "Whose debug log?",
    scenario:
      "Every night the ERP integration upserts Orders through the API as the user integration@globalmart.example. Some Orders fail with a vague error. You set a trace flag on your own user and wait for the next run, but no logs appear.",
    prompt: "Why are there no logs?",
    choices: [
      no("Debug logs are not available for API transactions", "API transactions are logged like any other, as long as the right user is traced."),
      no("The log level is too low, so nothing is captured", "A low level still produces a log, just a short one. No log at all means the user isn't traced."),
      ok("The trace flag is on your user, not the integration user", "Right. Set the trace flag on the integration user, with a short expiry, then wait for the next run."),
      no("Debug logs are deleted the moment the transaction ends", "Logs are kept for a while (and capped in size). They don't disappear immediately."),
    ],
    takeaway: "Trace the user who actually runs the code: integration user, Automated Process or Site guest user.",
  },
  {
    id: "ops-beg-003",
    difficulty: "Beginner",
    level: "admin",
    topics: ["Security", "Production Support"],
    title: "A new hire can't log in",
    scenario:
      "A new warehouse supervisor can't log in from the warehouse floor tablet. Her username and password are correct. It works from the office laptop.",
    prompt: "What's the fastest way to find the cause?",
    choices: [
      ok("Check her Login History for the failure reason", "Right. Login History shows the exact status, such as \"Restricted IP\" or \"Login hours\". Here it's likely a profile login IP range that excludes the warehouse network."),
      no("Reset her password and send a new email", "The password is correct. A reset doesn't fix an IP or hours restriction."),
      no("Give her the System Administrator profile for a day", "It might bypass the restriction, but it grants far too much and hides the real cause."),
      no("Ask the network team to whitelist all of Salesforce's IP ranges", "The restriction is on where users log in from, not on reaching Salesforce."),
    ],
    takeaway: "Login problems: read the Status column in Login History before you change anything.",
  },
  {
    id: "ops-beg-004",
    difficulty: "Beginner",
    level: "fundamentals",
    topics: ["DevOps", "Production Support"],
    title: "No emails from the sandbox",
    scenario:
      "QA tests the order confirmation email in the Full sandbox refreshed yesterday. The flow runs and the debug log shows the email action, but nothing reaches the tester's inbox.",
    prompt: "What's the most likely reason?",
    choices: [
      no("Flows can't send email in sandboxes", "They can. Something is stopping delivery, not the action."),
      no("The email template was not copied by the refresh", "Templates are metadata and are copied. The log shows the action ran."),
      no("The tester's email address is still the production address", "Close, but a refresh adds .invalid to user emails, and the org-level setting blocks the send first."),
      ok("Deliverability is set to System email only", "Right. New and refreshed sandboxes default to System email only, which protects real customers. Switch it to All email only for controlled tests."),
    ],
    takeaway: "Sandbox refreshes deliberately cut email off. Turn it on with care, and never with real customer addresses in the data.",
  },
  {
    id: "ops-beg-005",
    difficulty: "Beginner",
    level: "admin",
    topics: ["Data", "Integration"],
    title: "The picklist value nobody uses",
    scenario: "An admin deactivated the Order status value \"Dispatched\" because users never pick it. That night the warehouse system's status updates fail:",
    code: {
      lang: "text",
      source:
        "INVALID_OR_NULL_FOR_RESTRICTED_PICKLIST: Status: bad value for restricted picklist field: Dispatched",
    },
    prompt: "What's going on?",
    choices: [
      no("The warehouse user lost edit access on the Status field", "That would give a field or access error, not a picklist value error."),
      ok("The warehouse system still sends that value", "Right. Users never pick it, but a system does. Reactivate it, then agree a migration with the warehouse team before removing values."),
      no("Restricted picklists can't be updated through the API at all", "They can, as long as the value is active."),
      no("The warehouse system's token expired at the same time", "An expired token gives 401 or INVALID_SESSION_ID, not a picklist error."),
    ],
    takeaway: "Before removing a picklist value, check integrations, flows, Apex and reports, not just the UI.",
  },
  {
    id: "ops-beg-006",
    difficulty: "Beginner",
    level: "fundamentals",
    topics: ["Production Support"],
    title: "Which ticket is a P1?",
    scenario:
      "Four tickets arrive at once. (A) One rep can't upload a file. (B) Nobody can check out on the website, which is connected to Salesforce. (C) A dashboard shows last week's numbers. (D) A Flow sends a confirmation email with a typo.",
    prompt: "Which one do you treat as Priority 1?",
    choices: [
      no("A, because the user is blocked completely", "One blocked user is important, but the business keeps running."),
      ok("B, because all customers are blocked", "Right. Priority follows business impact times number of people affected. A checkout outage is the incident; the rest go in the queue."),
      no("C, because executives look at dashboards", "Stale data is annoying, but nobody is blocked from working."),
      no("D, because customers can see the mistake", "Embarrassing, but customers still get their orders."),
    ],
    takeaway: "Triage by impact and scope, not by who shouts loudest or what's easiest to fix.",
  },
  {
    id: "ops-beg-007",
    difficulty: "Beginner",
    level: "admin",
    topics: ["Flow", "Production Support"],
    title: "The record nobody can edit",
    scenario:
      "A rep says she can't edit an Opportunity she owns. She sees a lock icon, and the error says the record is locked. Her manager can edit it.",
    prompt: "What's the likely cause?",
    choices: [
      no("Another user has the record open in a second tab", "Salesforce doesn't lock records because someone is viewing them."),
      no("The Opportunity OWD changed to Read Only", "She's the owner, so OWD doesn't limit her."),
      ok("It's locked because it was submitted for approval", "Right. Approval processes lock records. Approvers and admins can edit; the submitter can recall it if the process allows."),
      no("UNABLE_TO_LOCK_ROW from a background job", "That's a short database lock with a different error, and it doesn't show a lock icon."),
    ],
    takeaway: "A lock icon on a record means an approval process, not a database problem.",
  },
  {
    id: "ops-beg-008",
    difficulty: "Beginner",
    level: "platform-developer-1",
    topics: ["Integration", "Production Support"],
    title: "REQUEST_LIMIT_EXCEEDED",
    scenario:
      "At 16:00 every integration starts failing with `REQUEST_LIMIT_EXCEEDED: TotalRequests Limit exceeded`. A new marketing tool was connected this morning and polls Salesforce for changes every few seconds.",
    prompt: "What's happening, and what's the first fix?",
    choices: [
      ok("The org's shared API allowance is spent; throttle the tool", "Right. Every integration shares one API allowance. Check API usage in System Overview, slow the polling tool, and move it to Change Data Capture."),
      no("Each user has a personal limit, so give the tool its own user", "The main limit is per org. Another user doesn't add capacity."),
      no("The limit resets at midnight UTC, so just wait", "The allowance is a rolling 24-hour window, and waiting leaves every integration down."),
      no("Upgrade every user to a Salesforce Platform licence", "Licences do affect the allowance, but buying them isn't a first response, and the poller would use it up again."),
    ],
    takeaway: "API calls are a shared, rolling budget. Polling burns it; events and CDC don't.",
  },
  {
    id: "ops-beg-009",
    difficulty: "Beginner",
    level: "admin",
    topics: ["Production Support", "Security"],
    title: "Seeing what the user sees",
    scenario:
      "A user in Germany says a Related List is missing on Account. On your admin user it's there. You need to reproduce the problem without asking for her password.",
    prompt: "What do you do?",
    choices: [
      no("Ask her to share her screen and send screenshots", "Helpful for context, but slow, and you can't inspect anything from a screenshot."),
      no("Temporarily give yourself her profile", "You'd change your own access, and you still wouldn't have her permission sets, role or record type."),
      no("Reset her password so you can log in as her", "Never. It locks her out and breaks accountability."),
      ok("Use Log in as, with access granted by the user", "Right. You see exactly her profile, permission sets, layout and record type assignments, and the session is audited."),
    ],
    takeaway: "Reproduce access and UI issues with Log in as. Never share or reset passwords.",
  },
  {
    id: "ops-beg-010",
    difficulty: "Beginner",
    level: "platform-developer-1",
    topics: ["Async", "Production Support"],
    title: "The nightly job that didn't run",
    scenario:
      "The loyalty points recalculation is a scheduled Apex job that runs at 01:00. This morning nobody's points changed. A developer says \"the schedule is fine\".",
    prompt: "Where can you see what happened to last night's run?",
    choices: [
      no("The Scheduled Jobs page, which shows each run's error message", "Scheduled Jobs shows the next and previous run times, but not why a run failed."),
      no("Setup Audit Trail, which logs every Apex execution", "The Audit Trail logs configuration changes, not job runs."),
      ok("The Apex Jobs page, which shows each run's status and first error", "Right. Apex Jobs shows whether the batch started, how many batches failed and the first error message."),
      no("The Debug Log list, which always keeps logs of scheduled jobs", "Only if a trace flag was active for the user who scheduled it."),
    ],
    takeaway: "Scheduled Jobs = when. Apex Jobs = what happened and why it failed.",
  },
  {
    id: "ops-beg-011",
    difficulty: "Beginner",
    level: "fundamentals",
    topics: ["Production Support", "DevOps"],
    title: "A release update with a deadline",
    scenario:
      "Setup shows a release update that Salesforce will enforce in six weeks. It changes how a security setting works for guest users on GlobalMart's customer site.",
    prompt: "What's the professional way to handle it?",
    choices: [
      no("Do nothing; Salesforce only enforces updates that are safe", "Enforced updates are safe for the platform, not necessarily for your customisations."),
      no("Enable it in production today to get it over with", "If it breaks the customer site, you've caused the outage yourself."),
      ok("Test it in a sandbox first, then enable it in production", "Right. Test it where breaking things is cheap, fix what breaks, and switch it on before the enforcement date."),
      no("Postpone it by opening a support case each release", "Some updates can't be postponed, and postponing just moves the risk."),
    ],
    takeaway: "Treat release updates like deployments: sandbox first, test, then production before the deadline.",
  },
  {
    id: "ops-beg-012",
    difficulty: "Beginner",
    level: "platform-developer-1",
    topics: ["Integration", "Production Support"],
    title: "Reading an integration log row",
    scenario: "GlobalMart's Integration_Log__c shows this row for a failed product sync:",
    code: {
      lang: "text",
      source:
        "Level: ERROR | Object: Product | Record: 01t5g00000AbCdE\nMessage: ERP API returned error: {\"code\":\"MAT-409\",\"message\":\"Material number already exists\"}",
    },
    prompt: "What does this tell you?",
    choices: [
      no("Salesforce couldn't reach the ERP at all", "The ERP answered with its own error code, so the connection worked."),
      no("The integration user lacks access to the product", "The call reached the ERP. Access in Salesforce isn't the failure here."),
      no("The ERP is down, so the sync should simply be retried", "Retrying sends the same create again and gets the same conflict."),
      ok("The ERP refused to create a material it already has", "Right. Salesforce probably lost the ERP's Id, so it tried to create instead of update. Store the ERP's Id on the product and update by it."),
    ],
    takeaway: "Read who produced the error: a connection error, a Salesforce error and a remote system's business error need different fixes.",
  },
];
