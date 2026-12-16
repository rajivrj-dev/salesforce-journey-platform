import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "model-globalmart-customers",
  context: `GlobalMart sells office supplies to other businesses. Before you joined, a contractor stored every customer in one custom object, \`Customer__c\`, with fields \`Company_Name__c\`, \`Contact_1_Name__c\`, \`Contact_1_Email__c\`, \`Contact_2_Name__c\` and so on up to Contact 3.

Sales now asks for three things: log every call against the person they spoke to, see all open deals for a company in one place, and email every buyer at a company when prices change. Some customers, like Northwind Retail, have 14 buyers.`,
  mentalModel: [
    {
      title: "1. An object is a table, a record is a row",
      body: "Salesforce stores data in objects. Each record is one row and each field is one column. If you find yourself numbering columns (Contact 1, Contact 2, Contact 3), the data wants to be its own object with one row per item.",
    },
    {
      title: "2. Relationships join the tables",
      body: "A **lookup** or **master-detail** field on a child record points to its parent. One Account can then have any number of Contacts, and each Contact knows its Account. Reports, related lists and email lists all follow these links.",
    },
    {
      title: "3. Standard objects come with features built in",
      body: "**Account** (the company), **Contact** (a person at it) and **Opportunity** (a deal) already power activity logging, related lists, email, duplicate rules, reports and most AppExchange apps. Custom objects get none of that for free.",
    },
    {
      title: "4. Model the business, not today's screen",
      body: "Ask: what are the real things, how many of each, and how do they relate? A company has many people and many deals. That shape decides the model.",
    },
  ],
  evidence: [
    {
      kind: "table",
      title: "Three Customer__c records today",
      columns: ["Company_Name__c", "Contact_1_Name__c", "Contact_2_Name__c", "Contact_3_Name__c"],
      rows: [
        ["Northwind Retail", "Priya Shah", "Tom Okafor", "Lena Fischer"],
        ["Contoso Offices", "Ravi Menon", "", ""],
        ["Northwind Retail (2)", "Ana Costa", "Ben Wu", "Mia Laurent"],
      ],
    },
    {
      kind: "text",
      title: "What Sales tried",
      body: "When Northwind added a fourth buyer, someone created a second record, **Northwind Retail (2)**. Deals are tracked in a spreadsheet because there is nowhere to put them.",
    },
  ],
  task: "You are asked to propose the data model before anything else gets built on top of Customer__c.",
  prompt: "Which model should GlobalMart move to?",
  options: [
    {
      label: "Add Contact 4 to Contact 20 fields on Customer__c so every buyer fits on one record",
      verdict: "wrong",
      explanation: "It delays the problem and makes it worse. Calls still can't be logged against a person, you can't email 'every buyer' without 20 merge fields, and the 21st buyer breaks it again.",
    },
    {
      label: "One Account per company, a Contact for each buyer, and an Opportunity for every deal",
      verdict: "best",
      explanation: "This matches the real shape: one company, many people, many deals. Activities log against the Contact, open deals show on the Account, and list emails go to all Contacts at an Account.",
    },
    {
      label: "Keep everyone as Leads and never convert them, since Leads already hold a company and a person",
      verdict: "wrong",
      explanation: "A Lead is one unqualified person, not a company with relationships. Unconverted Leads can't have Opportunities, and the same company would be spread over many unlinked Leads.",
    },
    {
      label: "Turn on Person Accounts so each buyer becomes their own account record with deals attached",
      verdict: "possible",
      explanation: "Person Accounts fit B2C, where the customer is an individual. GlobalMart sells to companies, so 14 buyers would become 14 unrelated accounts. It is also hard to turn off once enabled.",
    },
  ],
  reveal: {
    whatBreaks: [
      "The fourth buyer at any company: there is no field left, so people create duplicate company records.",
      "Activity history: calls can only be logged against the company row, not the person, so nobody knows who said what.",
      "Pipeline: deals live in a spreadsheet, so forecasts and reports can't see them.",
      "Every future feature: email, duplicate rules, reports and AppExchange apps expect Account and Contact.",
    ],
    saferDesign: {
      summary: "Migrate each Customer__c to one Account (merge the '(2)' duplicates), each Contact N field pair to a Contact on that Account, and load the deal spreadsheet as Opportunities linked to the Account. Keep Customer__c read-only until the migration is checked, then retire it.",
    },
    tradeoffs: [
      "A migration costs a few days now. Building more on Customer__c costs more every month, because every new feature inherits the workaround.",
      "If GlobalMart later sells to consumers too, Person Accounts can sit alongside business Accounts. Decide that separately.",
      "Some buyers work for several companies. Contacts to Multiple Accounts handles that without duplicating people.",
    ],
    takeaway: "Numbered fields mean a missing object. Model the real things and how many of each, and use standard objects when they fit.",
    readNext: [
      { href: "/deep-dive/lookup-vs-master-detail", label: "Lookup vs master-detail" },
      { href: "/path/admin/data-model", label: "Admin: Data Model" },
    ],
  },
};
