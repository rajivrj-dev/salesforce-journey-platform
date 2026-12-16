import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "ai-contact-region-trigger",
  context: `A teammate asked an AI coding assistant for "a trigger that copies the Account's region onto new Contacts and creates a welcome task for the account owner". The code came back in seconds, reads cleanly, has comments and a passing test with 100% coverage. It was deployed on Friday.

On Monday at 9:00, marketing loads 5,000 trade-show contacts with Data Loader (batch size 200).`,
  evidence: [
    {
      kind: "code",
      title: "ContactTrigger.trigger (as generated)",
      lang: "apex",
      source: `trigger ContactTrigger on Contact (before insert) {
    // Copy the account's region and welcome the owner
    for (Contact c : Trigger.new) {
        if (c.AccountId != null) {
            Account acc = [SELECT Region__c, OwnerId FROM Account WHERE Id = :c.AccountId];
            c.Region__c = acc.Region__c;

            Task t = new Task(
                OwnerId = acc.OwnerId,
                Subject = 'Welcome ' + c.LastName,
                ActivityDate = Date.today().addDays(2)
            );
            insert t;
        }
    }
}`,
    },
    {
      kind: "code",
      title: "ContactTriggerTest.cls (as generated)",
      lang: "apex",
      source: `@isTest
static void copiesRegion() {
    Account a = new Account(Name = 'Test', Region__c = 'West');
    insert a;
    Contact c = new Contact(LastName = 'Shah', AccountId = a.Id);
    insert c;
    System.assertEquals('West', [SELECT Region__c FROM Contact WHERE Id = :c.Id].Region__c);
}`,
    },
  ],
  task: "Review the code before Monday's load.",
  prompt: "What happens when the Data Loader job runs?",
  options: [
    {
      label: "Nothing unusual: Salesforce bulkifies triggers itself, so the query runs once for each batch of 200",
      verdict: "wrong",
      explanation: "Salesforce calls the trigger once per batch of up to 200 records, but the code inside runs exactly as written: one query and one insert per contact.",
    },
    {
      label: "Only accounts with more than 50,000 contacts fail, because of the query row limit",
      verdict: "possible",
      explanation: "The 50,000 row limit is real but irrelevant here: each query returns one row. The query count limit breaks long before any row limit.",
    },
    {
      label: "The trigger can't read Account fields in before insert, so Region__c is always blank",
      verdict: "wrong",
      explanation: "Before insert can query any other record, including the parent Account. The single-record test proves the copy itself works.",
    },
    {
      label: "Each 200-record batch fails on the 101st query, so every contact in that batch is rolled back",
      verdict: "best",
      explanation: "The query sits in the loop, so 200 contacts need 200 queries against a limit of 100. The 101st throws a LimitException, which can't be caught, and the whole batch fails. The insert in the loop would also hit the 150 DML limit.",
    },
  ],
  reveal: {
    whatBreaks: [
      "Any transaction with more than 100 contacts that have an Account: Data Loader, an import wizard, an integration or a Flow that creates contacts in bulk.",
      "Each failure rolls back its whole batch of 200, so the load reports thousands of errors with `System.LimitException: Too many SOQL queries: 101`.",
      "With 150 or more contacts, `insert t` in the loop also hits the 150 DML statement limit.",
      "The test passed because it inserts one contact. 100% coverage proves lines ran, not that they scale.",
    ],
    saferDesign: {
      summary: "Collect the Account Ids, query them once into a Map, set the field, and insert all tasks in one DML. Test with 200 records.",
      code: {
        lang: "apex",
        source: `trigger ContactTrigger on Contact (before insert) {
    Set<Id> accountIds = new Set<Id>();
    for (Contact c : Trigger.new) {
        if (c.AccountId != null) accountIds.add(c.AccountId);
    }
    if (accountIds.isEmpty()) return;

    Map<Id, Account> accounts = new Map<Id, Account>(
        [SELECT Region__c, OwnerId FROM Account WHERE Id IN :accountIds]
    );
    List<Task> tasks = new List<Task>();
    for (Contact c : Trigger.new) {
        Account acc = accounts.get(c.AccountId);
        if (acc == null) continue;
        c.Region__c = acc.Region__c;
        tasks.add(new Task(OwnerId = acc.OwnerId, Subject = 'Welcome ' + c.LastName,
                           ActivityDate = Date.today().addDays(2)));
    }
    insert tasks; // one DML for the whole batch
}
// Test: insert 200 contacts in one DML and assert every Region__c and 200 tasks.`,
      },
    },
    tradeoffs: [
      "Related records belong in an after insert handler. In before insert the contact has no Id yet, so the task can't be linked to the new person (WhoId).",
      "5,000 welcome tasks for one owner after a trade show is noise. Ask whether bulk loads should create tasks at all, for example skip when the contact source is an import.",
      "A formula field (Account.Region__c) avoids storing a copy at all, if reports don't need the value frozen at creation time.",
    ],
    takeaway: "AI-generated code is written for the example in the prompt, usually one record. Read every query and DML: if it sits inside a loop, it fails at bulk.",
    readNext: [
      { href: "/deep-dive/governor-limits-and-bulkification", label: "Governor limits and bulkification" },
      { href: "/errors/too-many-soql-queries-101", label: "Too many SOQL queries: 101" },
    ],
  },
};
