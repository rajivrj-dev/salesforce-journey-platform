import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "soql-inside-loop",
  context: `You wrote your first Apex trigger: when an Order is created, copy the customer's discount tier from the Account onto the Order. You tested it by creating one Order in the UI, and it worked.

Tonight the warehouse system loaded 450 Orders through the API. The load failed with \`System.LimitException: Too many SOQL queries: 101\` and none of the Orders were saved.`,
  mentalModel: [
    {
      title: "1. Triggers get records in batches",
      body: "A trigger doesn't run once per record. Salesforce passes up to **200 records at a time** in `Trigger.new`. One UI save is a batch of 1. A data load is batches of 200.",
    },
    {
      title: "2. Governor limits are per transaction",
      body: "Salesforce shares servers between many customers, so each transaction has limits. In a synchronous transaction you get **100 SOQL queries** and **150 DML statements**, however many records are in the batch.",
    },
    {
      title: "3. Bulkify: query once, use many times",
      body: "Collect the Ids you need in a `Set`, run **one** query outside the loop, put the results in a `Map`, then loop over the records and read from the Map.",
    },
    {
      title: "4. Test with 200, not 1",
      body: "A test that inserts one record can't show a bulk problem. Always add a test that inserts 200 records.",
    },
  ],
  evidence: [
    {
      kind: "code",
      title: "OrderTrigger.trigger",
      lang: "apex",
      source: `trigger OrderTrigger on Order__c (before insert) {
  for (Order__c o : Trigger.new) {
    Account acc = [SELECT Discount_Tier__c FROM Account WHERE Id = :o.Account__c];
    o.Discount_Tier__c = acc.Discount_Tier__c;
  }
}`,
    },
    {
      kind: "text",
      title: "Debug log summary",
      body: "Batch size 200 · SOQL queries: **101 of 100** · Error thrown on record 101.",
    },
  ],
  task: "Fix the trigger so tomorrow's load of 2,000 Orders succeeds.",
  prompt: "What is the right fix?",
  options: [
    {
      label: "Ask the warehouse team to load Orders in batches of 50 instead of 200",
      verdict: "wrong",
      explanation: "Smaller batches dodge the limit for now but make loads slower, and any other process that saves more than 100 Orders at once still fails.",
    },
    {
      label: "Wrap the query in try/catch so one failed lookup doesn't stop the other Orders",
      verdict: "wrong",
      explanation: "A LimitException can't be caught. The transaction stops either way.",
    },
    {
      label: "Collect Account Ids in a Set, query them once into a Map, then read from the Map",
      verdict: "best",
      explanation: "One query per batch whatever the batch size. 200 Orders use 1 SOQL query instead of 200.",
    },
    {
      label: "Move the logic into a @future method so it runs later with higher async limits",
      verdict: "possible",
      explanation: "Async transactions do get 200 SOQL queries, but a query per record still fails at 201 records, and the Order is saved without its tier until the job runs. Bulkify first.",
    },
  ],
  reveal: {
    whatBreaks: [
      "Any save of more than 100 records at once: data loads, integrations, list view mass edits, other automation updating Orders in bulk.",
      "The whole batch rolls back, so not even the first 100 Orders are saved.",
      "Other triggers and Flows on the same transaction share the same 100 queries, so the real limit is lower.",
    ],
    saferDesign: {
      summary: "Gather the parent Ids first, query once, then loop.",
      code: {
        lang: "apex",
        source: `trigger OrderTrigger on Order__c (before insert) {
  Set<Id> accountIds = new Set<Id>();
  for (Order__c o : Trigger.new) accountIds.add(o.Account__c);

  Map<Id, Account> accounts = new Map<Id, Account>(
    [SELECT Discount_Tier__c FROM Account WHERE Id IN :accountIds]
  );

  for (Order__c o : Trigger.new) {
    Account acc = accounts.get(o.Account__c);
    if (acc != null) o.Discount_Tier__c = acc.Discount_Tier__c;
  }
}`,
      },
    },
    tradeoffs: [
      "For a simple copy like this, a before-save Flow or a formula field might be enough, with no Apex at all.",
      "As triggers grow, move the logic into a handler class so it can be tested and reused.",
      "Maps cost heap memory; for very large related sets select only the fields you need.",
    ],
    takeaway: "Never put SOQL or DML inside a loop. Query once into a Map, and test with 200 records.",
    readNext: [
      { href: "/deep-dive/governor-limits-and-bulkification", label: "Governor limits and bulkification" },
      { href: "/errors/too-many-soql-queries-101", label: "Too many SOQL queries: 101" },
    ],
  },
};
