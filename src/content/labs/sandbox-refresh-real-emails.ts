import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "sandbox-refresh-real-emails",
  context: `GlobalMart refreshed its Full sandbox on Friday so QA could test the new "price change" email Flow against real data. On Monday morning, 2,300 real customers got an email saying their prices had gone up by 40%. The email came from the sandbox.

The QA lead says "but sandbox emails are switched off after a refresh". The admin who set up the test admits they turned email on so testers could see the emails arrive.`,
  mentalModel: [
    {
      title: "1. A sandbox is a copy of production",
      body: "Developer and Developer Pro sandboxes copy setup (metadata) only. **Partial Copy** adds a sample of records and **Full** copies all of them. So a Full sandbox holds every real customer, with real email addresses and phone numbers.",
    },
    {
      title: "2. A refresh protects users, not customers",
      body: "After a refresh, Salesforce adds `.invalid` to **user** email addresses and sets email deliverability to **System email only**. Contact, Lead and Person Account emails are copied unchanged. They are real addresses.",
    },
    {
      title: "3. One setting stands between test and customer",
      body: "Deliverability (Setup → Deliverability) controls whether the sandbox can email anyone. If someone sets it to **All email**, every Flow, alert and Apex email reaches the real address on the record.",
    },
    {
      title: "4. Protect the data, not just the switch",
      body: "A switch can be flipped by anyone with the right permission. Masking or scrambling customer contact details after each refresh means a mistake reaches nobody.",
    },
  ],
  evidence: [
    {
      kind: "table",
      title: "Sandbox setup audit trail",
      columns: ["Time", "User", "Action"],
      rows: [
        ["Fri 17:40", "Automated Process", "Sandbox refresh completed (Full copy)"],
        ["Mon 08:05", "a.patel (admin)", "Changed email deliverability from System email only to All email"],
        ["Mon 08:12", "qa.runner", "Bulk updated 2,300 Price_Book_Entry__c records"],
      ],
    },
    {
      kind: "text",
      title: "One customer Contact in the sandbox",
      body: "Name: **Priya Shah** · Email: **priya.shah@northwind-retail.com** (unchanged from production) · Owner email: **tom.okafor@globalmart.com.invalid**",
    },
  ],
  task: "Stop this happening after the next refresh, without blocking QA from testing emails.",
  prompt: "Which change prevents a repeat?",
  options: [
    {
      label: "Delete the email Flow from the sandbox before every QA cycle",
      verdict: "wrong",
      explanation: "Then QA can't test the Flow they were asked to test, and any other alert or Apex email still goes out if deliverability is on.",
    },
    {
      label: "Mask customer emails after each refresh, and only then switch deliverability to All email",
      verdict: "best",
      explanation: "Masking (with Data Mask or a post-refresh script) first means that when email is switched on, it reaches nobody real. QA tests email using their own test Contacts with their own addresses.",
    },
    {
      label: "Use Developer sandboxes for all email testing, because they never contain real records",
      verdict: "possible",
      explanation: "True, Developer sandboxes have no copied records, so they're safe for email tests. But QA here needs realistic data, and the Full sandbox still needs protecting for the next person who flips the switch.",
    },
    {
      label: "Remind admins in the release notes that sandbox email deliverability must stay off",
      verdict: "wrong",
      explanation: "A reminder relies on everyone remembering forever. The admin here knew and still changed it to help testers. Make the data safe so a mistake doesn't matter.",
    },
  ],
  reveal: {
    whatBreaks: [
      "Any Full or Partial Copy sandbox where deliverability is set to All email: every Flow, email alert, Apex email and some integrations reach real customers.",
      "Integrations configured in the sandbox can also call real systems (payments, ERP) if endpoints weren't changed after refresh.",
      "Phone numbers and addresses are just as real: SMS and print vendors can be triggered too.",
    ],
    saferDesign: {
      summary: "Write a post-refresh checklist and automate it. Run Data Mask (or a SandboxPostCopy Apex class) to scramble Contact, Lead and Person Account emails and phones. Keep deliverability on System email only, and only switch it on after masking. Point integrations at test endpoints through Named Credentials that are set per environment.",
      code: {
        lang: "apex",
        source: `global class GlobalMartPostCopy implements SandboxPostCopy {
  global void runApexClass(SandboxContext ctx) {
    // Hand masking to a Batch class: a Full sandbox has millions of Contacts.
    Database.executeBatch(new MaskContactEmailsBatch(), 2000);
  }
}`,
      },
    },
    tradeoffs: [
      "Masked data is less realistic: tests that match on real email domains need a few known test records instead.",
      "Data Mask is a paid add-on; a SandboxPostCopy batch is free but is code you must maintain and test.",
      "Developer sandboxes avoid the problem entirely but can't test data volume or real-world record shapes.",
    ],
    takeaway: "A refresh copies real customers. Make their contact details fake before anyone can switch email on.",
    readNext: [
      { href: "/deep-dive/sandbox-strategy", label: "Sandbox strategy" },
      { href: "/war-rooms/sandbox-orders-in-production-erp", label: "War room: sandbox orders in the production ERP" },
    ],
  },
};
