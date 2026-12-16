import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "ai-open-orders-query",
  context: `A developer asked an AI assistant for "a trigger helper that finds the customer's other open orders with refund notes, so we can warn the agent". The generated code reads well and passed review. It works in the developer sandbox, which has 4,000 Orders.

In production, Order__c has **31 million rows**. Since the deploy, saving a Case sometimes fails for service agents with the error below.`,
  evidence: [
    {
      kind: "code",
      title: "Generated helper (called from the Case trigger)",
      lang: "apex",
      source: `public static List<Order__c> openRefundOrders(Set<Id> accountIds) {
  return [
    SELECT Id, Name, Status__c
    FROM Order__c
    WHERE Status__c != 'Closed'
      AND Notes__c LIKE '%refund%'
      AND (Account__c IN :accountIds OR Account__c = null)
  ];
}`,
    },
    {
      kind: "code",
      title: "Error on Case save",
      lang: "text",
      source: `System.QueryException: Non-selective query against large object type (more than 200000 rows).
Consider an indexed filter or contact salesforce.com about custom indexing.`,
    },
    {
      kind: "table",
      title: "Order__c fields and indexes",
      columns: ["Field", "Indexed?", "Notes"],
      rows: [
        ["Account__c", "Yes (lookup)", "Most accounts have under 200 orders"],
        ["Status__c", "No", "88% of rows are Closed"],
        ["Notes__c", "No", "Long text area"],
        ["CreatedDate", "Yes (standard)", ""],
      ],
    },
  ],
  task: "Fix the helper before the next service shift.",
  prompt: "Why is the query non-selective, and what's the fix?",
  options: [
    {
      label: "The OR with Account__c = null stops the index being used; filter on Account__c IN :accountIds only",
      verdict: "best",
      explanation: "An OR is only selective if every branch is. 'Account__c = null' matches millions of orphan rows and nulls aren't indexed, so the whole WHERE falls back to a full scan. Filter by the indexed lookup alone (a few hundred rows), then check Status and Notes in Apex or with a selective extra filter.",
    },
    {
      label: "The != on Status__c is the only problem; ask Salesforce Support for a custom index on Status__c",
      verdict: "possible",
      explanation: "Negative filters can't use an index, so that's a real smell. But an index on Status__c wouldn't help the != filter, and the OR branch would still force a scan.",
    },
    {
      label: "The trigger runs too often; move the query to a Queueable so it runs asynchronously with higher limits",
      verdict: "wrong",
      explanation: "Selectivity isn't a governor limit that async raises. The same full scan of 31 million rows is just as slow and fails the same way.",
    },
    {
      label: "The LIKE filter is too slow; add LIMIT 50 to the query so it returns fewer rows",
      verdict: "wrong",
      explanation: "The leading-wildcard LIKE can't use an index, but LIMIT doesn't change how many rows must be scanned to find matches, so it stays non-selective.",
    },
  ],
  reveal: {
    whatBreaks: [
      "Any object over 200,000 rows queried from a trigger without a selective, indexed filter.",
      "Filters that can't use an index: !=, NOT IN, leading-wildcard LIKE, = null on most fields, and an OR where any branch is unindexed.",
      "It worked in a 4,000-row sandbox, so only production volume reveals it. Full sandboxes or the Query Plan tool would have shown it earlier.",
    ],
    saferDesign: {
      summary: "Drive the query from the indexed lookup, keep only positive filters, and check text in Apex. Check the plan with the Developer Console Query Plan tool against production-like volume.",
      code: {
        lang: "apex",
        source: `List<Order__c> result = new List<Order__c>();
for (Order__c o : [
  SELECT Id, Name, Status__c, Notes__c
  FROM Order__c
  WHERE Account__c IN :accountIds
    AND Status__c IN ('Open', 'Shipped', 'On Hold')
]) {
  if (o.Notes__c != null && o.Notes__c.containsIgnoreCase('refund')) result.add(o);
}
return result;`,
      },
    },
    tradeoffs: [
      "Filtering text in Apex costs CPU and heap; fine for a few hundred rows per account, not for accounts with huge order counts (data skew).",
      "A checkbox like Has_Refund_Note__c set on save makes the query cheaper and indexable, at the cost of one more field to maintain.",
      "AI assistants write queries that are logically correct for any size. Ask: how many rows, which index, and what does the Query Plan say?",
    ],
    takeaway: "On large objects, every filter branch must be selective and indexed. Logic that's correct can still be unusable at scale.",
    readNext: [
      { href: "/deep-dive/query-selectivity-and-indexes", label: "Query selectivity and indexes" },
      { href: "/deep-dive/data-skew", label: "Data skew" },
    ],
  },
};
