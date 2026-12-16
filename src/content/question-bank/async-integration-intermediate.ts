import type { Question, QuestionChoice } from "./types";

const ok = (label: string, explanation: string): QuestionChoice => ({ label, correct: true, explanation });
const no = (label: string, explanation: string): QuestionChoice => ({ label, correct: false, explanation });

/** Intermediate: async Apex, events and callouts in GlobalMart's ERP, payment and warehouse integrations. */
export const questions: Question[] = [
  {
    id: "int-int-001",
    difficulty: "Intermediate",
    level: "platform-developer-2",
    topics: ["Integration", "Security"],
    title: "Works for the admin, fails for everyone else",
    scenario:
      "The ERP Named Credential was set up by an admin, who clicked through the OAuth login once. Callouts work when the admin tests them. When sales reps trigger the same sync, it fails with an authentication error.",
    code: {
      lang: "xml",
      source:
        "<NamedCredential>\n    <label>ERP Integration Credential</label>\n    <principalType>NamedUser</principalType>\n    <protocol>OAuth</protocol>\n</NamedCredential>",
    },
    prompt: "Why does it fail for reps?",
    choices: [
      ok("It's per-user auth, and only the admin logged in", "Right. Per-user credentials need each user to log in to the ERP. For a system-to-system sync, use a named principal (one integration identity) and grant it through a permission set."),
      no("Reps need the Modify All Data permission to make callouts", "Callouts don't need Modify All Data. The credential's identity is what's missing."),
      no("The ERP blocks Salesforce's IP addresses for non-admin users", "The ERP can't tell which Salesforce user made the call except through the token."),
      no("Named Credentials only work in Apex running in system mode", "Named Credentials work in any context; access to the principal is controlled by permission sets."),
    ],
    takeaway: "Per-user principal = each user's own identity at the remote system. Named principal = one shared integration identity.",
  },
  {
    id: "int-int-002",
    difficulty: "Intermediate",
    level: "platform-developer-2",
    topics: ["Async", "Events", "Integration"],
    title: "Orders the ERP knows about but Salesforce doesn't",
    scenario:
      "The Order trigger publishes an Order_Placed__e platform event that the ERP middleware subscribes to. The event is configured as Publish Immediately. Finance finds ERP sales orders for Salesforce Orders that don't exist: their saves failed on a later validation rule.",
    prompt: "What's the fix?",
    choices: [
      no("Publish the event from a @future method so it runs later", "It runs after the transaction, but @future is the wrong tool and can't be called from every context. Publish behaviour already solves this."),
      no("Have the middleware wait five minutes before reading each event", "Waiting doesn't help: the event exists even though the Order was rolled back."),
      ok("Set the event's publish behaviour to Publish After Commit", "Right. Publish Immediately is for things that must survive a rollback, like error logs. Business events about saved data should publish after commit."),
      no("Delete the ERP order from a catch block in the trigger", "The trigger doesn't know about a later validation failure, and it would need a callout from a trigger."),
    ],
    takeaway: "Publish After Commit for business facts. Publish Immediately only for logs and alerts that must survive a rollback.",
  },
  {
    id: "int-int-003",
    difficulty: "Intermediate",
    level: "platform-developer-2",
    topics: ["Async", "Integration"],
    title: "A batch that calls the ERP",
    scenario:
      "A nightly batch sends each changed product to the ERP, one callout per record. It runs with the default scope of 200 and fails on every chunk with `System.LimitException: Too many callouts: 101`.",
    prompt: "What's the best change?",
    choices: [
      no("Implement Database.Stateful so the callout count is shared", "Stateful keeps member variables between chunks. It doesn't change the per-transaction callout limit."),
      ok("Lower the scope, or send one bulk request per chunk", "Right. Each execute() is a transaction with a 100-callout limit. Smaller scope fixes it now; a bulk endpoint fixes it properly and cuts API traffic."),
      no("Call a @future method for each record from execute()", "Batch execute can't call @future methods."),
      no("Raise the callout limit in Setup for this org", "Governor limits can't be raised in Setup."),
    ],
    takeaway: "Callout limits are per transaction, and each batch chunk is one transaction. Size the scope to the work per record.",
  },
  {
    id: "int-int-004",
    difficulty: "Intermediate",
    level: "platform-developer-2",
    topics: ["Async", "Large Data"],
    title: "The batch that runs out of memory",
    scenario:
      "A Database.Stateful batch reconciles 3 million payments against the gateway. It keeps every processed Payment__c in a member List so finish() can email a summary. It fails after a few hours with `Apex heap size too large`.",
    prompt: "What's the fix?",
    choices: [
      no("Lower the batch scope from 200 to 20", "The list still grows across all chunks, just in smaller steps."),
      no("Call Limits.getHeapSize() and clear the list near the limit", "You'd lose the data the summary needs."),
      no("Run the batch twice, each over half of the payments", "It postpones the failure and doubles the operational work."),
      ok("Keep only counters and a few Ids in state", "Right. Stateful state is serialised between every chunk. Keep integers, totals and a capped list of failures; write details to a log object."),
    ],
    takeaway: "Database.Stateful is for small running totals, never for collecting the records you processed.",
  },
  {
    id: "int-int-005",
    difficulty: "Intermediate",
    level: "platform-developer-2",
    topics: ["Async", "Testing"],
    title: "Chained Queueables in a test",
    scenario:
      "OrderSyncJob is a Queueable that syncs 50 Orders and then enqueues itself for the next 50. In production it works. Its test fails as soon as the job tries to enqueue the next one.",
    prompt: "What's the best way to make it testable?",
    choices: [
      no("Add @isTest(SeeAllData=true) so the job sees real queue state", "SeeAllData is about data visibility. It doesn't change async rules."),
      no("Use Test.startTest() twice to run both jobs", "startTest() can only be called once per test method."),
      ok("Skip the chain in tests and test each step on its own", "Right. Apex tests don't allow chaining Queueables. Make the chaining decision a separate method (hasMoreWork) and test it plus one execute()."),
      no("Replace System.enqueueJob with Database.executeBatch", "It changes the design to avoid a test problem, and batches have their own test restrictions."),
    ],
    takeaway: "Design async chains so one step can be tested on its own, with the 'enqueue next' decision isolated.",
  },
  {
    id: "int-int-006",
    difficulty: "Intermediate",
    level: "platform-developer-2",
    topics: ["Integration", "Async"],
    title: "Retrying when the ERP is down",
    scenario:
      "The ERP is unavailable for 20 minutes during its nightly patch. Product syncs during that window fail with HTTP 503. Right now they're lost until someone notices.",
    prompt: "What's a good retry design?",
    choices: [
      ok("Re-enqueue with a growing delay and a retry cap", "Right. Use System.enqueueJob with a delay that grows (1, 5, 15 minutes), track attempts, and after the last attempt log the failure for a person to handle."),
      no("Loop in the same transaction until the ERP answers 200", "You'll hit the callout limit or CPU time within seconds, and burn the ERP while it's recovering."),
      no("Retry immediately on every 4xx and 5xx response", "4xx errors are your request's fault and will fail again. Immediate retries also pile on during an outage."),
      no("Catch the exception and ask the user to click Sync again", "Users won't, and nightly jobs have no user."),
    ],
    takeaway: "Retry 5xx and timeouts with backoff and a limit. Don't retry 4xx. Always end with a visible failure.",
  },
  {
    id: "int-int-007",
    difficulty: "Intermediate",
    level: "platform-developer-2",
    topics: ["Events", "Integration"],
    title: "The CDC event with empty fields",
    scenario:
      "The warehouse system subscribes to AccountChangeEvent. When a rep changes only the phone number, the warehouse blanks the customer's shipping address in its own database.",
    prompt: "What's wrong in the subscriber?",
    choices: [
      no("CDC drops fields the integration user can't see", "Field access matters, but the rep changed only one field and the address was blank anyway."),
      ok("It treats fields missing from the delta as blank", "Right. Read changedFields in the event header and update only those. Fetch the full record when you need everything."),
      no("CDC events are delivered out of order, so an old address arrived later", "Ordering issues happen, but this pattern matches every single phone change."),
      no("The event should be Publish After Commit to include all fields", "That's a platform event setting. CDC always publishes after commit."),
    ],
    takeaway: "CDC update events are deltas. Use changedFields; never overwrite with what's absent.",
  },
  {
    id: "int-int-008",
    difficulty: "Intermediate",
    level: "platform-developer-2",
    topics: ["Integration", "Data"],
    title: "The ERP sends the same order twice",
    scenario:
      "The ERP pushes invoices into Salesforce through a custom REST endpoint. When the ERP's network times out, it resends. Finance sees duplicate Invoice__c records with the same ERP invoice number.",
    code: {
      lang: "apex",
      source:
        "@HttpPost\nglobal static String createInvoice(InvoiceDto dto) {\n    Invoice__c inv = new Invoice__c(ERP_Invoice_No__c = dto.number,\n                                    Amount__c = dto.amount);\n    insert inv;\n    return inv.Id;\n}",
    },
    prompt: "How do you make the endpoint safe to call twice?",
    choices: [
      no("Ask the ERP team to stop retrying", "Retries are correct behaviour after a timeout. The endpoint must cope with them."),
      no("Query for the invoice first and only insert if none is found", "Two requests arriving together can both find nothing and both insert."),
      no("Run a nightly job that deletes duplicates", "Duplicates exist all day, and reports and payments may already use them."),
      ok("Mark the ERP number as a unique External Id and upsert", "Right. The database enforces uniqueness, and a resend just updates the same record. That's idempotency by design."),
    ],
    takeaway: "Inbound endpoints must be idempotent: unique External Id plus upsert.",
  },
  {
    id: "int-int-009",
    difficulty: "Intermediate",
    level: "platform-developer-2",
    topics: ["Integration"],
    title: "One order, eleven API calls",
    scenario:
      "The e-commerce site creates an Order and its 10 lines in Salesforce with 11 separate REST calls. If call 7 fails, Salesforce has a half-built order, and the site is close to its API allowance.",
    prompt: "Which approach fixes both problems?",
    choices: [
      no("Use the Bulk API for each order", "Bulk API is for large asynchronous jobs, not one order that the customer is waiting for."),
      ok("One Composite request with allOrNone", "Right. One call creates the parent and children with references between them, and allOrNone rolls everything back if any part fails."),
      no("Create the lines first, then the order, so failures are easier to clean up", "Lines need the order's Id, and it's still 11 calls with no rollback."),
      no("Retry failed calls until they all succeed", "It's still 11+ calls, and retries can create duplicate lines."),
    ],
    takeaway: "Related records in one go: Composite API with allOrNone. Fewer calls, all or nothing.",
  },
  {
    id: "int-int-010",
    difficulty: "Intermediate",
    level: "platform-developer-2",
    topics: ["Async", "Apex"],
    title: "A future method inside a batch",
    scenario:
      "A batch updates loyalty tiers. A trigger on Contact calls a @future method to sync each change to the marketing platform. When the batch runs, every chunk fails.",
    prompt: "Why, and how do you fix it?",
    choices: [
      no("Batches run without sharing, so the trigger is skipped", "Sharing doesn't skip triggers; the trigger runs and that's the problem."),
      no("The marketing platform rate-limits Salesforce during the batch", "Then you'd see HTTP 429 responses, not chunk failures inside Salesforce."),
      no("Triggers don't fire for records changed by Batch Apex", "They do fire, which is why the @future call happens."),
      ok("Batches can't call @future; use a Queueable or event", "Right. @future can't be called from batch or future contexts. Check System.isBatch() or, better, use a Queueable or event that works in every context."),
    ],
    takeaway: "Trigger-launched async work must work in every context: UI, API, batch and other async jobs.",
  },
  {
    id: "int-int-011",
    difficulty: "Intermediate",
    level: "platform-developer-2",
    topics: ["Events", "Production Support"],
    title: "A platform event subscriber that gives up",
    scenario:
      "An Apex trigger on Payment_Received__e updates invoices. When an invoice is locked by a nightly batch, the trigger throws UNABLE_TO_LOCK_ROW and those events are never processed.",
    prompt: "What's the right pattern?",
    choices: [
      ok("Throw EventBus.RetryableException, with a retry cap", "Right. The platform redelivers the batch of events later. Check EventBus.TriggerContext.currentContext().retries and log after a few attempts."),
      no("Catch the exception and ignore it so the subscriber keeps running", "The subscriber keeps running and the payments are silently lost."),
      no("Increase the batch size of the event trigger to process more events at once", "More events per batch means more locks, not fewer."),
      no("Change the subscriber to a Process Builder process", "Process Builder is retired, and it doesn't solve locking."),
    ],
    takeaway: "Event subscribers: retry temporary errors with RetryableException; log permanent ones.",
  },
  {
    id: "int-int-012",
    difficulty: "Intermediate",
    level: "platform-developer-2",
    topics: ["Integration", "Production Support"],
    title: "Read timed out at exactly 10 seconds",
    scenario:
      "The stock availability call to the warehouse API fails with `System.CalloutException: Read timed out` during busy hours. Logs show every failure at almost exactly 10.0 seconds; the warehouse says their slowest answers take 14 seconds.",
    prompt: "What's the best response?",
    choices: [
      no("Increase the timeout to 120 seconds on the user's page load", "It may stop the error, but users will stare at a spinner for two minutes and you'll hit concurrent request limits."),
      no("Retry the call three times in the same transaction", "Three 10-second attempts can't make a 14-second answer arrive."),
      ok("Raise the 10-second default a little, and go async", "Right. Set req.setTimeout() just above the real worst case, and move slow lookups to a Queueable or cached value so users don't wait."),
      no("Ask the warehouse to add more servers", "They may need to, but you still need sensible timeouts and design on your side."),
    ],
    takeaway: "Know the 10-second default. Set timeouts on purpose, and keep slow calls out of the user's way.",
  },
];
