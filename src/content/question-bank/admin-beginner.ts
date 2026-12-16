import type { Question, QuestionChoice } from "./types";

const ok = (label: string, explanation: string): QuestionChoice => ({ label, correct: true, explanation });
const no = (label: string, explanation: string): QuestionChoice => ({ label, correct: false, explanation });

/** Beginner: GlobalMart's first month with a new admin. Data model, security, Flow, data and reporting. */
export const questions: Question[] = [
  {
    id: "adm-beg-001",
    difficulty: "Beginner",
    level: "admin",
    topics: ["Security"],
    title: "The rep who can't see an Account",
    scenario:
      "GlobalMart's Account OWD is Private. Priya, a sales rep in the West region, says she can't open the Account \"Northwind Foods\", which is owned by Marco in the East region. Priya's profile has Read on Accounts. There is no sharing rule for Accounts yet.",
    prompt: "Why can't Priya see the record?",
    choices: [
      no("Her profile is missing Read access on the Account object", "She has object Read. Object access says which kinds of record she may touch, not which individual records."),
      ok("Private OWD: only the owner, managers above and shares see it", "Right. Object permission is necessary but not enough. A criteria or owner-based sharing rule, a team or a manual share would open it."),
      no("Field-level security hides the Account Name field from her", "FLS hides a field, not the whole record. She would see the record with a blank field."),
      no("The page layout assigned to her profile has no Account Name field", "Layouts control what's shown on a record she can already open. They never block access."),
    ],
    takeaway: "Debug visibility in order: object permission, then OWD, then role hierarchy, then sharing rules, teams and manual shares.",
  },
  {
    id: "adm-beg-002",
    difficulty: "Beginner",
    level: "admin",
    topics: ["Data Model"],
    title: "Order lines without an Order",
    scenario:
      "GlobalMart stores orders in a custom object Order__c and the lines in Order_Line__c. Finance complains that when an Order is deleted, its lines stay behind as orphans, and the order total has to be calculated by a nightly report export.",
    prompt: "Which change fixes both problems with the least effort?",
    choices: [
      no("Add a validation rule that blocks deleting Orders that have lines", "It stops orphans by stopping deletes, which Finance didn't ask for, and it does nothing for the totals."),
      no("Write an Apex trigger that deletes lines and recalculates the total", "It works, but it's code to maintain for something the platform gives you with configuration."),
      ok("Make it master-detail and add a roll-up summary field", "Right. Master-detail cascades deletes to the lines and allows a SUM roll-up on the parent. Check first that no line has a blank Order, or the conversion fails."),
      no("Add a lookup filter so a line can only point to an active Order", "Lookup filters restrict which parent can be chosen. They don't cascade deletes or roll anything up."),
    ],
    takeaway: "Master-detail = the child can't live without the parent: cascade delete, inherited sharing, roll-up summaries.",
  },
  {
    id: "adm-beg-003",
    difficulty: "Beginner",
    level: "admin",
    topics: ["Flow"],
    title: "The discount that never saves",
    scenario:
      "An admin built a record-triggered flow on Opportunity, set to run **after** the record is saved, that sets Discount_Percent__c to 10 when Amount is over 50,000. Users see the field change only after refreshing, and the debug log shows a second save of the same record each time.",
    prompt: "What's the better design?",
    choices: [
      ok("Make it a before-save flow that sets the field directly", "Right. Fast field updates on the same record belong in before-save flows: no second save, no re-running automation, and much faster."),
      no("Keep the after-save flow but add a Pause element before the update", "Pause only exists in autolaunched or orchestrated paths that can wait. It also wouldn't remove the extra save."),
      no("Replace it with a workflow rule field update, which runs earlier", "Workflow rules are retired for new automation, and their field updates also cause a re-save."),
      no("Add a scheduled path that runs one hour after the save", "That delays the value by an hour and still updates the record in a separate save."),
    ],
    takeaway: "Same-record field updates: before-save. Other records, emails or callouts: after-save.",
  },
  {
    id: "adm-beg-004",
    difficulty: "Beginner",
    level: "admin",
    topics: ["Data"],
    title: "Loading 40,000 customers from the old system",
    scenario:
      "GlobalMart is moving 40,000 customers from a legacy billing system. Each row has the legacy customer number. The load will be run again next week with corrections, and you must not create duplicates the second time.",
    prompt: "How should the load be set up?",
    choices: [
      no("Use the Data Import Wizard, and delete everything before each re-run", "Delete-and-reload breaks every related record and history that pointed at the old Ids."),
      ok("Upsert with Data Loader on an External Id for the legacy number", "Right. Upsert matches on the External Id: existing rows update, new rows insert, and the second run creates no duplicates."),
      no("Turn on a duplicate rule that blocks matching names during the load", "Name matching misses typos and blocks real customers who share a name. It also rejects rows instead of updating them."),
      no("Insert with Data Loader, then run a merge job for the duplicates afterwards", "That creates the duplicates first and cleans them later. Merging 40,000 records is slow and risky."),
    ],
    takeaway: "Every migration key from another system becomes an External Id, and every repeatable load becomes an upsert.",
  },
  {
    id: "adm-beg-005",
    difficulty: "Beginner",
    level: "admin",
    topics: ["Reporting", "Security"],
    title: "Every director sees every region",
    scenario:
      "The new \"Pipeline by Region\" dashboard's running user is set to the Sales VP. The West, East and Central directors all open it and see the whole company's pipeline, including deals they shouldn't see.",
    prompt: "What's the cause?",
    choices: [
      no("The source report uses the \"All Opportunities\" filter instead of \"My Opportunities\"", "The filter matters, but the dashboard still evaluates it as the running user, the VP."),
      no("The directors have \"View All Data\" on their profiles", "Possible in a messy org, but the setup described explains it fully: a fixed running user."),
      ok("Everyone sees the data the running user (the VP) can see", "Right. Switch to a dynamic dashboard (run as the logged-in user) so each director sees only what their role allows."),
      no("Dashboards ignore sharing rules and always show all data", "Dashboards respect sharing for whoever the running user is. That's exactly why the VP's view leaks."),
    ],
    takeaway: "A dashboard's running user decides whose data is shown. Pick dynamic dashboards when viewers have different access.",
  },
  {
    id: "adm-beg-006",
    difficulty: "Beginner",
    level: "admin",
    topics: ["Security"],
    title: "Edit access for one team, temporarily",
    scenario:
      "During a three-week stock audit, the warehouse team needs to edit the Inventory_Count__c field on Product. Normally they only read Products. After the audit, access must go back to read-only.",
    prompt: "What's the cleanest way to grant this?",
    choices: [
      no("Clone their profile, add Edit, then switch them back after the audit", "It works, but it creates a profile to maintain and forces two risky mass profile changes."),
      ok("A permission set with edit access, assigned with an expiry date", "Right. Permission sets add access without touching profiles, and assignments can expire automatically on the audit's end date."),
      no("Change the Product OWD to Public Read/Write for three weeks", "OWD controls record visibility for everyone, and it doesn't grant object or field edit permissions at all."),
      no("Make them owners of all Product records for the audit", "Ownership affects record access, not field-level security. It also breaks reports and integrations that rely on owners."),
    ],
    takeaway: "Profiles are a minimal base. Extra or temporary access goes in permission sets, ideally with an expiry date.",
  },
  {
    id: "adm-beg-007",
    difficulty: "Beginner",
    level: "admin",
    topics: ["Data Model"],
    title: "Two kinds of Case, one object",
    scenario:
      "GlobalMart's Service team handles both delivery complaints and warranty claims as Cases. Warranty claims need a Serial Number and a different Status path with an Inspection step. Delivery complaints must never show those.",
    prompt: "How do you model this?",
    choices: [
      no("Create a second custom object Warranty_Claim__c", "That splits Case history, entitlements, queues and reports across two objects for no real gain."),
      no("Hide the fields with CSS in a custom Lightning component", "Fragile, unsupported and unnecessary. Hiding fields in the UI is not a data model."),
      no("Use one page layout and a validation rule to block warranty fields", "Users would still see fields that don't apply, and validation errors are a poor way to guide them."),
      ok("Two record types with their own layouts and picklists", "Right. Record types give each process its own picklist values and layouts on one object, so reporting stays in one place."),
    ],
    takeaway: "Same object, different processes: record types. Different data with its own lifecycle: a new object.",
  },
  {
    id: "adm-beg-008",
    difficulty: "Beginner",
    level: "admin",
    topics: ["Flow", "Production Support"],
    title: "The flow error email",
    scenario: "The admin receives this email after a user tried to close a Case:",
    code: {
      lang: "text",
      source:
        "Error element Update_Related_Asset (FlowRecordUpdate).\nThis error occurred when the flow tried to update records:\nFIELD_CUSTOM_VALIDATION_EXCEPTION: Warranty end date can't be in the past.\nFlow: Case_Closed_Update_Asset, version 7",
    },
    prompt: "What's the first thing to check?",
    choices: [
      ok("The Asset validation rule and the date the flow writes", "Right. The flow's update tripped a validation rule on Asset. Either the flow writes a bad date or the rule is too strict for this case. Add a fault path so users get a clear message."),
      no("Whether the user has a licence that allows running flows", "The flow ran and reached the update element, so licensing isn't the problem."),
      no("Whether Case_Closed_Update_Asset version 7 is activated", "The error names version 7 as the running version, so it is active."),
      no("The Case page layout, to see if the Status field is read-only", "The failure is on the related Asset update, not on the Case save."),
    ],
    takeaway: "Flow fault emails name the element and the platform error. Read the error code first: it usually points straight at the rule.",
  },
  {
    id: "adm-beg-009",
    difficulty: "Beginner",
    level: "fundamentals",
    topics: ["DevOps"],
    title: "Where to build the new approval",
    scenario:
      "A consultant wants to build a new discount approval process directly in production \"because it's only configuration\". GlobalMart has a Developer sandbox and a Full sandbox refreshed last month.",
    prompt: "What's the right advice?",
    choices: [
      no("Fine: configuration changes can't break anything in production", "Configuration breaks production all the time: a new required field or validation rule can stop integrations instantly."),
      ok("Build in a Developer sandbox, test in Full, then deploy", "Right. Build where mistakes are free, test with production-like data and volumes, then deploy a known package of changes."),
      no("Build in the Full sandbox, then recreate it by hand in production", "Rebuilding by hand means production gets something nobody actually tested."),
      no("Build in production, but only outside business hours", "Off-hours still hit integrations and scheduled jobs, and nothing has been tested."),
    ],
    takeaway: "Every change, clicks included, goes build → test → deploy. Production is never the first place a change runs.",
  },
  {
    id: "adm-beg-010",
    difficulty: "Beginner",
    level: "admin",
    topics: ["Data", "Security"],
    title: "The integration user and the duplicate rule",
    scenario:
      "Marketing turned on a duplicate rule on Lead with Action on Create = Block. The next morning, the web-to-lead integration's error log is full of DUPLICATES_DETECTED, and campaign leads are missing.",
    prompt: "What's the safest change?",
    choices: [
      no("Delete the duplicate rule; duplicates are better than lost leads", "That reopens the duplicate problem Marketing was solving."),
      no("Give the integration user System Administrator so rules are skipped", "Admins aren't exempt from duplicate rules, and it's a huge security risk."),
      ok("Set the rule to Allow with an alert, and merge duplicates later", "Right. Inbound leads should never be silently dropped. Let them in, flag them, and merge them with a process."),
      no("Ask the website team to check for duplicates before sending", "The website can't see Salesforce data, and it moves the problem to the wrong system."),
    ],
    takeaway: "Blocking rules and unattended integrations don't mix: alert and report instead, or scope the rule out for system users.",
  },
  {
    id: "adm-beg-011",
    difficulty: "Beginner",
    level: "admin",
    topics: ["Reporting"],
    title: "Accounts without Opportunities",
    scenario: "The Sales VP asks for a list of Accounts that have had no Opportunity at all this year, so reps can call them.",
    prompt: "How do you build it?",
    choices: [
      no("A standard Accounts with Opportunities report filtered to this year", "That report type only returns Accounts that do have Opportunities."),
      no("Export all Accounts and Opportunities to Excel and compare them", "It works once, but it's manual, stale by tomorrow and can't be scheduled."),
      no("A summary report on Opportunities grouped by Account, with a zero filter", "An Opportunity report can never show an Account that has no Opportunities."),
      ok("An Accounts report with a WITHOUT Opportunities cross filter", "Right. Cross filters answer \"with\" and \"without\" questions, and the subfilter limits it to this year's Opportunities."),
    ],
    takeaway: "\"Records without related records\" = a cross filter with WITHOUT.",
  },
  {
    id: "adm-beg-012",
    difficulty: "Beginner",
    level: "admin",
    topics: ["Security", "Integration"],
    title: "Reading the integration settings",
    scenario:
      "You inherit GlobalMart's ERP integration. In Setup you find a custom metadata record with fields Base_URL__c, Client_ID__c and Client_Secret__c, filled in with real values, and the Is_Active__c checkbox ticked.",
    prompt: "What's the main concern?",
    choices: [
      no("Custom metadata can't be deployed between orgs", "It deploys fine. That's actually part of the problem: the secret travels with every deployment and sandbox."),
      ok("The secret is readable and copied into every sandbox", "Right. Secrets belong in Named Credentials and External Credentials, where they're encrypted and access is controlled by permission set."),
      no("The checkbox should be a picklist with Active and Inactive", "A style choice, not a risk."),
      no("Custom metadata records count against the data storage limit", "Custom metadata doesn't use data storage."),
    ],
    takeaway: "Endpoints and secrets: Named Credential plus External Credential. Never custom metadata, custom settings or code.",
  },
  {
    id: "adm-beg-013",
    difficulty: "Beginner",
    level: "admin",
    topics: ["Flow", "Data"],
    title: "A data load that breaks a flow",
    scenario:
      "A record-triggered flow on Product sends an email to the product manager. It works for single edits. During a 20,000-row Data Loader update, the job fails with a limit error and none of the email alerts arrive.",
    prompt: "What's the most likely cause?",
    choices: [
      no("Data Loader always bypasses flows, so they never run", "Flows do run for Data Loader saves. That's why the load hit the limit."),
      no("The product manager's mailbox rejected too many emails", "The failure is inside Salesforce, which rolled back the batch, so no emails were sent."),
      ok("Elements inside a loop multiply across 200-record chunks", "Right. Data Loader saves 200 records per transaction. Elements inside loops multiply per record, and single-email limits apply to the whole transaction."),
      no("Flows only support 200 records, so 20,000 is above the maximum", "Saves arrive in chunks of 200. Bulk-safe flows handle 20,000 rows without trouble."),
    ],
    takeaway: "Test every flow with a 200-record load. Never put Get, Update or Action elements inside a loop.",
  },
];
