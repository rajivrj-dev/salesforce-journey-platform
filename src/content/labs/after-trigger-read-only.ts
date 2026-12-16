import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "after-trigger-read-only",
  context: `Your first ticket as a developer: when an Opportunity is updated to **Closed Won**, set \`Won_Date__c\` to today. You wrote a trigger, it saved, and the first rep to close a deal in production got this error on screen.`,
  mentalModel: [
    {
      title: "1. A trigger runs while the record is being saved",
      body: "Apex triggers run inside the save. Salesforce hands you the records in `Trigger.new`. You don't fetch them, and you usually don't save them yourself.",
    },
    {
      title: "2. Before triggers change the record being saved",
      body: "In a **before** trigger the records haven't been written yet. Assign a field on `Trigger.new` and it is saved with the record, with no DML and no extra query.",
    },
    {
      title: "3. After triggers react once it is saved",
      body: "In an **after** trigger the record is written and has an Id, so `Trigger.new` is read-only. Use after triggers to change **other** records: create a task, update the parent Account.",
    },
    {
      title: "4. Updating the same record from an after trigger loops",
      body: "Calling `update` on the records you are saving starts the whole save again, including this trigger. That is how recursion and extra DML start.",
    },
  ],
  evidence: [
    {
      kind: "code",
      title: "OpportunityTrigger.trigger",
      lang: "apex",
      source: `trigger OpportunityTrigger on Opportunity (after update) {
    for (Opportunity opp : Trigger.new) {
        Opportunity old = Trigger.oldMap.get(opp.Id);
        if (opp.StageName == 'Closed Won' && old.StageName != 'Closed Won') {
            opp.Won_Date__c = Date.today();
        }
    }
}`,
    },
    {
      kind: "code",
      title: "The error the rep saw",
      lang: "text",
      source: `OpportunityTrigger: execution of AfterUpdate
caused by: System.FinalException: Record is read-only
Trigger.OpportunityTrigger: line 5, column 1`,
    },
  ],
  task: "Fix the trigger so Won_Date__c is set when a deal is won, using the least work for the database.",
  prompt: "What is the right fix?",
  options: [
    {
      label: "Make it a before update trigger and set the field on Trigger.new, with no DML",
      verdict: "best",
      explanation: "Before triggers can change the records being saved for free: no query, no DML, no second save. This is exactly what before triggers are for.",
    },
    {
      label: "Keep it after update, query the opportunities again and call update on them",
      verdict: "possible",
      explanation: "It works, but it spends a query and a DML, and the update fires this trigger again. You then need a recursion guard to stop it looping. All of that to do what a before trigger does free.",
    },
    {
      label: "Wrap line 5 in try/catch so the save goes through and the error stops reaching reps",
      verdict: "wrong",
      explanation: "The error goes away and so does the feature: the field is never set. Catching an exception you don't understand hides the bug and leaves bad data.",
    },
    {
      label: "Move the field update into an @future method called from the after trigger",
      verdict: "wrong",
      explanation: "The future method's update fires the trigger again in a new transaction, the field is set seconds later, and future calls from triggers on bulk loads hit async limits.",
    },
  ],
  reveal: {
    whatBreaks: [
      "Every Closed Won update: `Trigger.new` is read-only in an after trigger, so assigning a field throws `FinalException` and the whole save rolls back.",
      "With the re-query and update workaround: each save becomes two saves, other triggers and flows run twice, and a missing recursion guard can hit the 16-deep trigger limit.",
    ],
    saferDesign: {
      summary: "Use before update and assign the field directly. Comparing against Trigger.oldMap keeps it to real stage changes only.",
      code: {
        lang: "apex",
        source: `trigger OpportunityTrigger on Opportunity (before update) {
    for (Opportunity opp : Trigger.new) {
        Opportunity old = Trigger.oldMap.get(opp.Id);
        if (opp.StageName == 'Closed Won' && old.StageName != 'Closed Won') {
            opp.Won_Date__c = Date.today();
        }
    }
}`,
      },
    },
    tradeoffs: [
      "A before-save record-triggered Flow (Fast Field Updates) does this with no code. Choose one tool per object so the logic lives in one place.",
      "As triggers grow, move the logic into a handler class with one trigger per object. Start the habit now.",
    ],
    takeaway: "Same record: before trigger, no DML. Other records: after trigger. If you are calling update on Trigger.new's records, stop and check.",
    readNext: [
      { href: "/deep-dive/trigger-order-of-execution", label: "Trigger order of execution" },
      { href: "/deep-dive/trigger-handler-pattern", label: "Trigger handler pattern" },
    ],
  },
};
