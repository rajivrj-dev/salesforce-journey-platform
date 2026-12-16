import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "invoice-lines-relationship",
  context: `GlobalMart is moving invoices from spreadsheets into Salesforce. You've created two custom objects: \`Invoice__c\` and \`Invoice_Line__c\`. Now you need to connect them.

Finance's rules: every line belongs to exactly one invoice, the invoice must show its **total** of all line amounts, deleting a draft invoice must delete its lines, and anyone who can see an invoice can see its lines.`,
  mentalModel: [
    {
      title: "1. Two kinds of relationship field",
      body: "A **lookup** is a loose link: the child can exist alone, has its own owner and its own sharing. A **master-detail** is a tight link: the child can't exist without its parent.",
    },
    {
      title: "2. What master-detail gives you",
      body: "With master-detail the parent can have **roll-up summary** fields (SUM, COUNT, MIN, MAX of children). Deleting the parent deletes the children. The child has no owner of its own: it inherits sharing from the parent.",
    },
    {
      title: "3. What lookup gives you",
      body: "A lookup child keeps its own owner and sharing, can be optional, and survives if the parent is deleted (the field is cleared, or deletion is blocked). Totals need a Flow or Apex instead of a roll-up field.",
    },
    {
      title: "4. Let the rules choose",
      body: "Write the business rules down, then match them: must it always have a parent? Should it disappear with the parent? Should parent access decide child access? Do you need totals?",
    },
  ],
  evidence: [
    {
      kind: "table",
      title: "Finance's rules",
      columns: ["Rule", "Needs"],
      rows: [
        ["Every line belongs to one invoice", "Required parent"],
        ["Invoice shows the total of its lines", "Sum of child amounts"],
        ["Delete draft invoice → delete its lines", "Cascade delete"],
        ["See the invoice → see its lines", "Child sharing follows parent"],
      ],
    },
  ],
  task: "Create the relationship field on Invoice_Line__c.",
  prompt: "Which relationship meets all four rules?",
  options: [
    {
      label: "Master-detail from Invoice_Line__c to Invoice__c, with a roll-up summary for the total",
      verdict: "best",
      explanation: "It matches every rule: the parent is required, deleting the invoice deletes its lines, lines inherit the invoice's sharing, and a roll-up summary field sums the amounts with no automation.",
    },
    {
      label: "Required lookup from Invoice_Line__c to Invoice__c, plus a record-triggered Flow to sum the line amounts",
      verdict: "possible",
      explanation: "It can work, but you rebuild by hand what master-detail gives for free: totals (and their edge cases on delete and reparent), cascade delete and shared access. More moving parts for the same result.",
    },
    {
      label: "Lookup from Invoice__c to Invoice_Line__c, so each invoice points at its lines",
      verdict: "wrong",
      explanation: "The relationship field always goes on the child. A lookup on the invoice can point at only one line.",
    },
    {
      label: "A text field on each line holding the invoice number, matched in reports",
      verdict: "wrong",
      explanation: "Text isn't a relationship: no related list, no totals, no cascade delete, no shared access, and typos break the link.",
    },
  ],
  reveal: {
    whatBreaks: [
      "With a lookup, lines get their own owners: a line created by an integration user may be invisible to the rep who owns the invoice.",
      "Flow-built totals drift when lines are deleted, undeleted or moved to another invoice unless every case is handled.",
      "Deleting an invoice with a lookup leaves orphan lines that still appear in reports.",
    ],
    saferDesign: {
      summary: "Master-detail on Invoice_Line__c pointing to Invoice__c. Roll-up summary Total__c = SUM(Invoice_Line__c.Amount__c). Leave reparenting off so a line can't be moved to another invoice. If finance needs some lines to have their own owners later, that's a sign to revisit the choice.",
    },
    tradeoffs: [
      "Master-detail is hard to change later: converting to lookup needs all roll-ups removed, and the other way needs every child to have a parent.",
      "Very busy parents (thousands of children updated at once) can hit record locking, because each child save updates the parent's roll-up.",
      "An object can have at most two master-detail relationships.",
    ],
    takeaway: "If the child can't exist alone, should share the parent's access and needs totals, choose master-detail.",
    readNext: [
      { href: "/deep-dive/lookup-vs-master-detail", label: "Lookup vs master-detail" },
      { href: "/errors/unable-to-lock-row", label: "UNABLE_TO_LOCK_ROW" },
    ],
  },
};
