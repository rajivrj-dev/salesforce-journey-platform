import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "renewal-opportunity-automation",
  context: `GlobalMart sells yearly supply contracts. The sales director wants this: **when a contract Opportunity is marked Closed Won, create next year's renewal Opportunity** for the same Account, due 11 months later, owned by the same rep.

You are the only admin. A developer on another team offers to "just write a trigger". An old blog post you found says to use Workflow Rules or Process Builder.`,
  mentalModel: [
    {
      title: "1. Clicks before code",
      body: "Salesforce lets admins build automation with **Flow**, without writing code. Choose code (Apex) only when Flow can't do the job well: very complex logic, heavy data volumes or things Flow simply can't reach.",
    },
    {
      title: "2. One automation tool, not three",
      body: "Workflow Rules and Process Builder are **retired**: you can't create new ones, and Salesforce asks teams to move them to Flow. New automation goes in Flow (or Apex).",
    },
    {
      title: "3. Record-triggered Flows run when data changes",
      body: "A **record-triggered Flow** starts when a record is created or updated. **Before-save** is for changing the same record quickly. **After-save** is for creating or updating *other* records, like a new renewal Opportunity.",
    },
    {
      title: "4. Run once, not every save",
      body: "Set the entry condition so the Flow runs only when the Stage **changes to** Closed Won. Otherwise every later edit of a won deal makes another renewal.",
    },
  ],
  evidence: [
    {
      kind: "table",
      title: "What should happen",
      columns: ["Event", "Expected result"],
      rows: [
        ["Contract Opp → Closed Won", "One renewal Opp, Close Date + 11 months, same Account and Owner"],
        ["Won Opp edited later (e.g. Description)", "Nothing new created"],
        ["Rep closes 40 Opps in a list view at once", "40 renewals, no errors"],
      ],
    },
  ],
  task: "Build the renewal automation so the director has it next week.",
  prompt: "What do you build?",
  options: [
    {
      label: "A Process Builder process on Opportunity that creates the renewal record",
      verdict: "wrong",
      explanation: "Process Builder is retired: you can't create new processes, and existing ones should move to Flow.",
    },
    {
      label: "An Apex trigger written by the other team, deployed with a test class",
      verdict: "possible",
      explanation: "It would work, but it adds code you can't maintain yourself for a job Flow does well. Choose Apex when Flow can't cope.",
    },
    {
      label: "An after-save record-triggered Flow that runs only when Stage changes to Closed Won",
      verdict: "best",
      explanation: "After-save because it creates a different record. The 'only when changed to' entry condition stops duplicates on later edits, and record-triggered Flows handle the 40-at-once list view update in bulk.",
    },
    {
      label: "A scheduled Flow every night that creates renewals for all of yesterday's Closed Won contracts",
      verdict: "wrong",
      explanation: "It works some of the time but delays renewals by a day, and needs extra logic to avoid creating renewals twice if it reruns. A record-triggered Flow is simpler and immediate.",
    },
  ],
  reveal: {
    whatBreaks: [
      "Without 'only when the record is updated to meet the condition', every edit of a won Opportunity creates another renewal.",
      "A before-save Flow can't create other records, so the build fails or someone moves logic into the wrong place.",
      "Building in retired tools means a migration project later, and mixing tools on one object makes the order of execution hard to predict.",
    ],
    saferDesign: {
      summary: "Record-triggered Flow on Opportunity, after save, when a record is created or updated. Entry conditions: StageName = Closed Won AND Type is Contract or Renewal (so each renewal creates next year's), run 'only when a record is updated to meet the condition requirements'. Create Records: Opportunity with Name (Account name + next year + ' Renewal'), StageName = the first open stage, AccountId, OwnerId, Type = Renewal and CloseDate = ADDMONTHS(CloseDate, 11). Add a fault path that emails the admin.",
    },
    tradeoffs: [
      "Flow is maintainable by admins, but complex Flows get hard to read. Split big logic into subflows.",
      "If renewal rules grow (pricing, products copied, approvals), an Apex service may become the better home.",
      "One record-triggered Flow per object and context keeps order of execution predictable.",
    ],
    takeaway: "New automation goes in Flow first. After-save creates other records, and entry conditions decide how often it fires.",
    readNext: [
      { href: "/deep-dive/clicks-or-code", label: "Clicks or code?" },
      { href: "/deep-dive/flow-types-explained", label: "Flow types explained" },
    ],
  },
};
