import type { Question, QuestionChoice } from "./types";

const ok = (label: string, explanation: string): QuestionChoice => ({ label, correct: true, explanation });
const no = (label: string, explanation: string): QuestionChoice => ({ label, correct: false, explanation });

/** Expert: triage GlobalMart production incidents from the evidence a support lead would actually have. */
export const questions: Question[] = [
  {
    id: "inc-exp-001",
    difficulty: "Expert",
    level: "war-rooms",
    topics: ["Production Support"],
    title: "First ten minutes of a P1",
    scenario:
      "At 10:05, checkout starts failing for every customer. A new record-triggered flow on Order went live at 10:00. Engineers want to dig through debug logs to find the exact root cause before changing anything.",
    prompt: "What should the incident lead do first?",
    choices: [
      no("Collect logs from at least ten failed orders so the analysis is complete", "Evidence matters, but every minute of analysis is a minute of lost sales. Capture a sample in parallel, not first."),
      ok("Deactivate the new flow now, and analyse afterwards", "Right. The change that lines up with the start time is the fastest lever. Restore service, keep the evidence, then explain it."),
      no("Email all customers to warn them about checkout problems", "Communication is needed, but through the status channel and after stopping the bleeding."),
      no("Open a Salesforce support case and wait for their findings", "The trigger is your own deployment. Salesforce support can't roll it back for you."),
    ],
    takeaway: "In an incident: mitigate first, diagnose second. The most recent change is the first suspect.",
  },
  {
    id: "inc-exp-002",
    difficulty: "Expert",
    level: "war-rooms",
    topics: ["Large Data", "Production Support"],
    title: "Lock errors at 01:00",
    scenario:
      "Every night between 01:00 and 01:40, the ERP's customer upserts fail with UNABLE_TO_LOCK_ROW. During the day they never fail. Apex Jobs shows the loyalty-tier batch starts at 01:00 and updates the same Accounts.",
    prompt: "What's the most effective fix?",
    choices: [
      no("Add retries in the ERP until the upsert succeeds", "Retries help with occasional locks, but these two jobs collide for 40 minutes every night."),
      no("Raise the lock timeout in Setup", "There's no lock-timeout setting to change."),
      no("Convert the batch to run without sharing", "Sharing mode doesn't affect row locks."),
      ok("Reschedule one job so the two never overlap", "Right. Two writers on the same rows at the same time will lock. Separate them in time, and process in a consistent order to reduce lock chains."),
    ],
    takeaway: "Recurring lock errors at the same time of day = two jobs fighting over the same rows. Separate them.",
  },
  {
    id: "inc-exp-003",
    difficulty: "Expert",
    level: "war-rooms",
    topics: ["Apex", "Production Support"],
    title: "CPU errors only on data loads",
    scenario: "After Friday's release, UI saves are fine, but the nightly Bulk API product load fails with `Apex CPU time limit exceeded`. The release added this to the Product trigger handler:",
    code: {
      lang: "apex",
      source:
        "for (Product2 p : newProducts) {\n    for (Product2 other : newProducts) {\n        if (p.Id != other.Id && p.ProductCode == other.ProductCode) {\n            p.addError('Duplicate product code in this load');\n        }\n    }\n}",
    },
    prompt: "What's the cause?",
    choices: [
      ok("A nested loop that makes 40,000 comparisons per chunk", "Right. It grows with the square of the batch size: invisible for one record, expensive for 200. Use a Map from ProductCode to records for one pass."),
      no("Bulk API runs Apex with a lower CPU limit than the UI", "The synchronous CPU limit is the same. The load just sends 200 records at once."),
      no("addError is expensive and should be replaced with an exception", "addError is cheap. And throwing would fail the whole chunk instead of one record."),
      no("The Bulk API skips triggers, so the error must come from a flow", "The Bulk API does run triggers. The error is in this code."),
    ],
    takeaway: "Test every trigger with 200 records. Nested loops over Trigger.new are a classic hidden O(n²).",
  },
  {
    id: "inc-exp-004",
    difficulty: "Expert",
    level: "war-rooms",
    topics: ["Events", "Production Support"],
    title: "The subscriber that went quiet",
    scenario:
      "Invoices haven't updated from Payment_Received__e events since yesterday afternoon. Setup → Platform Events → Subscriptions shows the Apex trigger subscriber in state **Suspended**, after a deployment broke it for an hour.",
    prompt: "What do you do after deploying the fix?",
    choices: [
      no("Delete and recreate the trigger to reset it", "Recreating it starts a new subscription at the newest event, so all events in between are lost."),
      ok("Resume the subscription from where it stopped", "Right. Resuming continues from the last processed event, within the retention window. Resuming at the tip would skip the missed payments."),
      no("Republish all of yesterday's payments manually from the gateway's dashboard", "Unnecessary if the events are still retained, and it risks duplicates."),
      no("Nothing: suspended subscribers restart on their own after a fix", "Suspended subscribers stay suspended until someone resumes them."),
    ],
    takeaway: "Know where subscriptions live, and resume from the stopping point to replay what was missed.",
  },
  {
    id: "inc-exp-005",
    difficulty: "Expert",
    level: "war-rooms",
    topics: ["Integration", "Security", "Production Support"],
    title: "invalid_grant on Monday morning",
    scenario: "The warehouse's server-to-server integration uses the OAuth JWT bearer flow with a certificate uploaded to its connected app. On Monday every call fails:",
    code: {
      lang: "text",
      source:
        "POST /services/oauth2/token\n400 {\"error\":\"invalid_grant\",\"error_description\":\"invalid assertion\"}\n\nSetup > Certificate and Key Management: wms_jwt_cert  Expires: last Sunday",
    },
    prompt: "What's the fix, and the lesson?",
    choices: [
      no("Reset the integration user's password and security token", "The JWT flow doesn't use the password, so resetting it changes nothing."),
      no("Switch the integration to username and password login for now", "It works around it with a weaker, often blocked flow, and leaves the real cause in place."),
      ok("Replace the expired certificate and track expiry dates", "Right. The signed assertion can't be checked against an expired certificate. Track certificate expiry with alerts weeks ahead."),
      no("Increase the connected app's refresh token policy to never expire", "The JWT flow doesn't use refresh tokens; it signs a new assertion each time."),
    ],
    takeaway: "Expired certificates cause outages on a predictable date. Inventory them and alert well before expiry.",
  },
  {
    id: "inc-exp-006",
    difficulty: "Expert",
    level: "war-rooms",
    topics: ["Security", "Apex"],
    title: "Order data on the public site",
    scenario:
      "A security researcher reports that, without logging in, they can call an Aura endpoint on GlobalMart's help site and receive other customers' order numbers and addresses. The guest user profile has no access to Order__c.",
    code: {
      lang: "apex",
      source:
        "public without sharing class OrderLookupController {\n    @AuraEnabled\n    public static List<Order__c> findOrders(String email) {\n        return [SELECT Name, Ship_To__c, Amount__c FROM Order__c\n                WHERE Customer_Email__c = :email];\n    }\n}",
    },
    prompt: "How is data leaking, and what's the immediate fix?",
    choices: [
      no("The guest profile secretly has View All on Order__c", "The profile has no access. The class doesn't check it."),
      no("Aura endpoints ignore all security settings for guest users", "They respect the class's sharing and the Apex class access you grant. The class switches those checks off."),
      no("The researcher must have stolen a customer's session", "No login is needed: the endpoint is reachable by guests."),
      ok("A guest-callable class running without sharing", "Right. Remove the class from the guest profile, then redesign: verify the customer (login or a signed link) and query in user mode."),
    ],
    takeaway: "Guest-accessible Apex must be treated as a public API: with sharing, user mode, and no data without proof of identity.",
  },
  {
    id: "inc-exp-007",
    difficulty: "Expert",
    level: "war-rooms",
    topics: ["Security", "Production Support"],
    title: "A connected app exporting at 03:00",
    scenario:
      "Event Monitoring alerts at 03:10: the marketing connected app's user has run bulk queries on Contact, Account and Case, 2.4 million rows so far, from an IP range GlobalMart has never seen. The user agent isn't the vendor's usual one.",
    prompt: "What's the first action?",
    choices: [
      ok("Revoke the app's OAuth tokens and block the app", "Right. Contain first: revoking tokens stops the export. Keep the Event Monitoring data, then rotate any secrets found in exported records."),
      no("Email the vendor and ask whether they're running a migration", "Ask, yes, but after you've stopped the export. Every minute is more data gone."),
      no("Reset the passwords of every user in the org", "Token-based access doesn't depend on users' passwords, and mass resets cause chaos."),
      no("Delete the exported records' fields to make the data useless", "The data has already left; deleting it only harms GlobalMart."),
    ],
    takeaway: "Suspected token theft: revoke and block first, investigate second, rotate any secrets that lived in the data.",
  },
  {
    id: "inc-exp-008",
    difficulty: "Expert",
    level: "war-rooms",
    topics: ["LWC", "Production Support"],
    title: "Broken after a Salesforce release",
    scenario:
      "The weekend after a Salesforce seasonal release, a GlobalMart LWC stops formatting phone numbers. Its code calls `this.template.querySelector('lightning-input').shadowRoot.querySelector('input')` to change the inner input.",
    prompt: "What's the real problem?",
    choices: [
      no("Salesforce introduced a bug in lightning-input; open a case and wait", "The component relied on internals that are not a supported API. Salesforce can change them at any release."),
      ok("It reaches into a base component's internal DOM, which can change", "Right. Use the component's public API (value, setCustomValidity, events) or build your own input. Internal structure can change at any release."),
      no("The component's API version is too old and must be raised", "Raising the version won't make reaching into another component's shadow DOM supported."),
      no("Lightning Web Security must be turned off for the org", "Disabling the security architecture to keep unsupported code working is the wrong trade."),
    ],
    takeaway: "Only use public APIs of base components. Test in a preview sandbox before each seasonal release.",
  },
  {
    id: "inc-exp-009",
    difficulty: "Expert",
    level: "war-rooms",
    topics: ["Flow", "Production Support"],
    title: "Order confirmations stop at 14:00",
    scenario:
      "From 14:00, customers stop receiving order confirmation emails, and a support flow fails with `SINGLE_EMAIL_LIMIT_EXCEEDED`. In the morning, a new flow started emailing every Case update to the customer.",
    prompt: "What happened?",
    choices: [
      no("The email provider blocked GlobalMart as a spammer", "Then the error would come from the mail system, not a Salesforce limit."),
      no("Order confirmation templates were deleted", "That gives a template error, not a limit error."),
      ok("The new flow used up the daily email allowance", "Right. Single emails to external addresses share a daily org allowance. Fix the noisy flow, and send bulk or marketing email through a proper service."),
      no("Users must have the Send Email permission to trigger confirmations", "The emails worked until 14:00 for the same users."),
    ],
    takeaway: "Daily email limits are shared by every automation. One noisy flow can silence critical emails.",
  },
  {
    id: "inc-exp-010",
    difficulty: "Expert",
    level: "war-rooms",
    topics: ["Async", "Production Support"],
    title: "Too many queueable jobs",
    scenario:
      "Order updates from the UI work. When the same updates come from the nightly OrderSyncJob (a Queueable), they fail with `Too many queueable jobs added to the queue: 2`. The Order trigger enqueues a TaxRecalcJob.",
    prompt: "Why does it fail only in the nightly job?",
    choices: [
      no("The nightly job runs as the Automated Process user, which can't enqueue jobs", "Automated contexts can enqueue jobs. The limit is about how many."),
      ok("An async transaction may enqueue only one more Queueable job", "Right. From an async context, only one child job can be enqueued. Detect async context and do the work inline, chain once, or use a Platform Event."),
      no("Queueables can't update Orders, only Batch Apex can", "Queueables can update any record."),
      no("The flex queue is full because too many jobs ran today", "That would be a different error, and it would affect UI updates too."),
    ],
    takeaway: "Trigger-launched async work must check where it's running. Async contexts have stricter enqueue limits.",
  },
  {
    id: "inc-exp-011",
    difficulty: "Expert",
    level: "war-rooms",
    topics: ["Integration", "Security", "Production Support"],
    title: "Everything stopped when Dave left",
    scenario:
      "On Monday, the ERP, the BI tool and the marketing sync all fail with `INVALID_SESSION_ID` or \"user is inactive\". HR deactivated Dave, a developer who left on Friday. Login History shows all three integrations used his username.",
    prompt: "What's the immediate fix, and the lasting fix?",
    choices: [
      no("Reactivate Dave permanently; integrations are more important", "It restores service but leaves a former employee's account with broad access."),
      no("Change the integrations to use the admin's own user", "Same mistake again, with the admin's job changes now risking an outage."),
      no("Turn off session timeouts so tokens never expire", "The problem is the inactive user, not the session length."),
      ok("Briefly restore, then give each integration its own user", "Right. Restore service briefly and safely, then give each integration its own non-person user with minimal access and documented ownership."),
    ],
    takeaway: "Never run integrations as a person. People leave; integration users shouldn't.",
  },
  {
    id: "inc-exp-012",
    difficulty: "Expert",
    level: "war-rooms",
    topics: ["Flow", "Production Support"],
    title: "Maximum trigger depth exceeded",
    scenario:
      "Two teams each added a record-triggered flow. Flow A updates the Account's Last_Order_Date__c when an Order changes. Flow B updates all open Orders when an Account changes. Now editing either fails with `maximum trigger depth exceeded`.",
    prompt: "What's the right fix?",
    choices: [
      ok("Entry conditions so each flow only runs on the fields it needs", "Right. With \"only when updated to meet the criteria\" and ISCHANGED-style conditions, A's update doesn't wake B. Also review whether one team should own both."),
      no("Turn one of the flows into Apex, which doesn't recurse", "Apex triggers recurse just as easily, and you'd add code without fixing the design."),
      no("Run both flows asynchronously so they're in separate transactions", "They'd still trigger each other, just as an endless chain of background jobs."),
      no("Delete Flow B; Flow A is more important", "It stops the loop by dropping a business requirement."),
    ],
    takeaway: "Two automations that update each other's objects need strict entry conditions, and ideally one owner.",
  },
];
