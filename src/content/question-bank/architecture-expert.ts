import type { Question, QuestionChoice } from "./types";

const ok = (label: string, explanation: string): QuestionChoice => ({ label, correct: true, explanation });
const no = (label: string, explanation: string): QuestionChoice => ({ label, correct: false, explanation });

/** Expert: architecture decisions for GlobalMart at scale. Data volumes, sharing, integration, security, delivery. */
export const questions: Question[] = [
  {
    id: "arc-exp-001",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Large Data", "Security"],
    title: "One user owns four million Accounts",
    scenario:
      "Every Account created by the e-commerce site is owned by the integration user, who sits in a role under \"Sales Operations\". There are 4 million of them. Role changes in Sales Operations now take hours to recalculate, and moving a user between roles times out.",
    prompt: "What's the best fix?",
    choices: [
      no("Make the Account OWD Public Read/Write so sharing isn't calculated", "It hides the symptom by giving everyone access to every customer, which GlobalMart's data rules forbid."),
      ok("Take the system owner out of the role hierarchy", "Right. Ownership skew under a role forces huge sharing recalculations up the hierarchy. A role-less or isolated owner avoids that; assign real owners when reps take over accounts."),
      no("Defer sharing calculations permanently", "Deferral is for planned maintenance windows. Leaving it on means access is wrong."),
      no("Split the Accounts into four integration users of one million each", "Better than one, but if they keep the same role the recalculation cost stays almost the same."),
    ],
    takeaway: "Ownership skew (over ~10,000 records per owner) plus a role = slow sharing. Isolate big system owners from the hierarchy.",
  },
  {
    id: "arc-exp-002",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Large Data", "Production Support"],
    title: "The Anonymous Customer Account",
    scenario:
      "Guest checkouts create a Contact under a single Account called \"Anonymous Customer\", which now has 900,000 Contacts. During sales, parallel order loads fail with UNABLE_TO_LOCK_ROW, and the errors always mention that Account.",
    prompt: "What's the long-term fix?",
    choices: [
      no("Retry the failed loads in serial mode every night", "Serial mode reduces locking but makes the load slow, and the daytime failures continue."),
      no("Add FOR UPDATE to every query on the Account", "FOR UPDATE takes more locks, which makes contention worse."),
      no("Turn off the triggers on Contact during sales events", "It might reduce lock time, but it breaks the automation and doesn't remove the shared parent."),
      ok("Stop parenting every guest Contact to one shared Account", "Right. Each child insert briefly locks its parent. With 900,000 children on one parent, parallel loads queue on that lock. Remove the shared parent."),
    ],
    takeaway: "Account data skew: one parent with 10,000+ children causes lock contention and slow sharing. Design it out.",
  },
  {
    id: "arc-exp-003",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Large Data", "SOQL"],
    title: "The open orders query",
    scenario:
      "Order__c has 30 million rows; 2% are open. The service console's query `WHERE Status__c != 'Closed' AND OwnerId = :userId` started timing out last month.",
    prompt: "What should the architect recommend?",
    choices: [
      ok("A positive filter on an indexed Is_Open__c field", "Right. Negative filters (!=, NOT IN) can't use indexes efficiently. A selective positive filter on an indexed field lets the optimiser read 600,000 rows instead of 30 million."),
      no("Add LIMIT 50 so the query returns fewer rows", "LIMIT reduces rows returned, not rows scanned when no index is usable."),
      no("Move the query into a Batch job", "A service console needs answers in real time."),
      no("Ask Salesforce support for a skinny table with all Order fields", "Skinny tables help some cases, but with every field they lose their benefit, and the filter is still negative."),
    ],
    takeaway: "Selective = indexed field + positive filter + returns a small share of rows. Use the Query Plan tool to prove it.",
  },
  {
    id: "arc-exp-004",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Large Data", "Architecture"],
    title: "Eight years of orders",
    scenario:
      "GlobalMart keeps 8 years of orders for tax law, but users only work with the last 18 months. Storage costs are rising and list views are slow. Auditors occasionally need old orders within two working days.",
    prompt: "What's the best archiving strategy?",
    choices: [
      no("Delete orders older than 18 months; auditors can use backups", "Restoring from backups for an audit is slow and risky, and may break the legal retention rules."),
      no("Keep everything and buy more data storage", "It doesn't fix slow list views and queries, and the cost keeps growing every year."),
      ok("Archive old orders, but keep them reachable", "Right. Keep the working set small and fast. Archive with a scheduled job and show old orders through a lookup page or External Objects when needed."),
      no("Move old orders into a second Salesforce org", "That's an expensive, complicated archive with no real benefit over Big Objects or a data warehouse."),
    ],
    takeaway: "Hot data in standard objects, cold data archived but reachable. Archiving is part of the design, not an afterthought.",
  },
  {
    id: "arc-exp-005",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture", "Integration"],
    title: "Live stock levels on the product page",
    scenario:
      "5,000 store staff open Product records all day and want to see stock levels from the warehouse system. Stock changes about every minute. The warehouse API allows 20 requests per second.",
    prompt: "Which design fits best?",
    choices: [
      no("A callout from the record page every time it opens", "5,000 users clicking all day will exceed 20 requests per second at peaks, and pages fail when the API is slow."),
      no("External Objects with OData, queried live on every view", "Same load problem, plus every list view and report becomes a live query against the warehouse."),
      no("A nightly batch that copies stock into Salesforce", "Stock changes every minute, so nightly numbers are wrong for most of the day."),
      ok("An event-fed copy, plus a live check at checkout", "Right. Most screens show a recent copy cheaply. The one place where accuracy really matters (reserving stock) makes the live call."),
    ],
    takeaway: "Match freshness to the decision: cached or event-fed data for viewing, a live call where a mistake costs money.",
  },
  {
    id: "arc-exp-006",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Security", "Architecture"],
    title: "Sharing for 200,000 customer portal users",
    scenario:
      "GlobalMart is launching a customer portal on Experience Cloud with 200,000 customer users on a high-volume licence. Each customer must see only their own Orders and Cases.",
    prompt: "How should access be designed?",
    choices: [
      no("Give each customer a role under their Account so sharing rules apply", "High-volume customer users don't have roles, and 200,000 roles would wreck sharing performance anyway."),
      ok("Private OWDs plus sharing sets based on the user's Account", "Right. Sharing sets are built for high-volume users: access is derived from the lookup, without role hierarchy or share-table explosions."),
      no("Run the portal's Apex without sharing and filter by Account in every query", "One forgotten filter leaks every customer's data. Platform sharing should do this."),
      no("Manual shares created by a trigger for every Order and Case", "Millions of share rows and a trigger to maintain, when sharing sets do it declaratively."),
    ],
    takeaway: "High-volume portal users: sharing sets (and share groups), not roles and sharing rules.",
  },
  {
    id: "arc-exp-007",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture", "Events"],
    title: "Three systems want every order",
    scenario:
      "The ERP, the warehouse and the marketing platform each need new orders. Today the Order trigger makes three callouts in three Queueables. Adding a fourth system next quarter means more Apex, and one slow system delays the others.",
    prompt: "What's the architect's recommendation?",
    choices: [
      no("Combine the three callouts into one Queueable to save async jobs", "Fewer jobs, but now one failure blocks all three systems."),
      no("Let each system poll Salesforce for new orders every minute", "Polling wastes API calls and adds delay. Three pollers is worse than one push."),
      ok("Publish one Order_Placed event that each system subscribes to", "Right. Salesforce announces the fact once. Subscribers are independent, can replay missed events, and a fourth system needs no Salesforce change."),
      no("Move the integrations into a scheduled flow that runs every 15 minutes", "Slower, harder to monitor and still point-to-point."),
    ],
    takeaway: "One producer, many consumers: publish an event, don't call each consumer.",
  },
  {
    id: "arc-exp-008",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Security", "Integration"],
    title: "The integration user with keys to everything",
    scenario:
      "GlobalMart's six connected apps (ERP, marketing, a chat widget, a BI tool and two others) all log in as one integration user with System Administrator, API Enabled and OAuth scope `full`. The CISO read about attackers stealing a third-party app's OAuth tokens to export Salesforce data.",
    prompt: "What's the strongest improvement?",
    choices: [
      ok("A separate least-privilege user per app", "Right. Separate identities limit what one stolen token can reach and make logs readable. Add Event Monitoring alerts for large exports."),
      no("Rotate the shared user's password every 30 days", "OAuth refresh tokens keep working after a password change unless revoked, and the user still has full access."),
      no("Turn on MFA for the integration user", "MFA protects interactive logins. Token-based API access by a compromised app bypasses it."),
      no("Move the integration user to a role at the bottom of the hierarchy", "System Administrator with View All and Modify All ignores the role hierarchy entirely."),
    ],
    takeaway: "Every integration gets its own minimal identity. A stolen token should only open one small door.",
  },
  {
    id: "arc-exp-009",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["DevOps", "Architecture"],
    title: "Four teams, one org, weekly clashes",
    scenario:
      "Four delivery teams work in one GlobalMart org. They deploy with change sets built by hand. Each release, one team overwrites another's changes to the Order page layout or a shared Apex class, and nobody knows who changed what.",
    prompt: "What should the architect introduce first?",
    choices: [
      no("A rule that only one team may deploy each week", "It slows everyone down and still doesn't tell you what's in production."),
      no("A second production org for each team", "Splitting the business to avoid a tooling problem creates far bigger integration problems."),
      no("A spreadsheet where teams record every component they change", "Manual tracking is always out of date, and it doesn't stop overwrites."),
      ok("Git as the source of truth, with CI validation", "Right. With version control, conflicts show up in merges instead of production. Later, split shared code into packages with clear owners."),
    ],
    takeaway: "Multi-team orgs need source-driven delivery: Git, pull requests, automated validation, then modular packages.",
  },
  {
    id: "arc-exp-010",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Apex", "Flow", "Architecture"],
    title: "Saving an Order takes nine seconds",
    scenario:
      "Saving an Order runs two record-triggered flows, three Apex triggers from different teams and a managed package. At peak, saves take 9 seconds of CPU and some fail with `Apex CPU time limit exceeded`. Each team says its own automation is fast.",
    prompt: "What's the best plan?",
    choices: [
      ok("Profile the whole save and move non-urgent work async", "Right. CPU time is shared by everything in the save. Measure with debug logs, keep only what must happen in-save, and move notifications and syncs to async."),
      no("Ask Salesforce to raise the CPU limit for the org", "The limit can't be raised."),
      no("Rewrite all the flows in Apex because Apex is faster", "Some logic may move, but the issue is the total work done in one save, not the tool."),
      no("Remove the managed package because it's the slowest part", "You might not be able to, and the debug log may show your own automation is the bigger cost."),
    ],
    takeaway: "Governor limits are shared by every automation on the save. Own the whole order of execution, not just your part.",
  },
  {
    id: "arc-exp-011",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Data", "Large Data"],
    title: "Migrating 50 million records in a weekend",
    scenario:
      "GlobalMart is moving 50 million orders and lines from its old CRM over one weekend. A test load in the Full sandbox ran 30 hours with many lock errors and triggered thousands of emails.",
    prompt: "Which plan should the architect choose?",
    choices: [
      no("Load everything in parallel with the Bulk API as fast as possible", "Parallel loads of children under the same parents are exactly what caused the lock errors."),
      ok("Bypass automation, defer sharing, sort by parent", "Right. Turn off non-essential automation with bypass switches, defer sharing calculation, sort children by parent Id, and load in dependency order with the Bulk API."),
      no("Load through the UI with the Data Import Wizard in small batches", "The wizard tops out at 50,000 records per import. It would take months."),
      no("Split the load over six weekends to reduce risk", "Six partial cutovers means six periods of data in two systems and a much harder rollback."),
    ],
    takeaway: "Large migrations: bypass automation, defer sharing, sort by parent, load in dependency order, rehearse.",
  },
  {
    id: "arc-exp-012",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture", "Security"],
    title: "An acquired company in another country",
    scenario:
      "GlobalMart acquires a retailer in the EU. Its customer data must stay in the EU by contract, its sales process is completely different, and it shares no customers with GlobalMart. Leadership asks whether to put it in the existing org.",
    prompt: "What's the strongest recommendation?",
    choices: [
      no("Always one org: it's the Salesforce best practice", "Single org is a strong default, but data residency and unrelated processes are classic reasons to split."),
      no("Put it in the existing org and hide the data with sharing rules", "Sharing controls who sees data, not where it's stored."),
      ok("A separate EU-hosted org, integrated for reporting", "Right. Residency rules out a shared non-EU org, processes don't overlap and there are no shared customers, so the cost of multi-org is justified."),
      no("Ask the acquired company to stay on its old CRM", "Possible short-term, but it avoids the decision rather than making it."),
    ],
    takeaway: "Default to one org. Split for hard reasons: data residency, unrelated processes, no shared customers.",
  },
];
