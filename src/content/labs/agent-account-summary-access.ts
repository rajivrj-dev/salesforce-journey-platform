import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "agent-account-summary-access",
  context: `GlobalMart is building an **employee agent** for its 900 sales reps: "Summarise this account before my call". The summary pulls open opportunities, recent cases, contract notes and the account's credit status.

The delivery team's design note says: "Reps complain that summaries miss things. The custom summary action will query through an integration user with View All Data, in a without sharing Apex class, so every summary is complete." You are the domain architect signing off the design.`,
  evidence: [
    {
      kind: "table",
      title: "What reps can see today (role hierarchy and sharing)",
      columns: ["Data", "Rep's own accounts", "Other teams' accounts"],
      rows: [
        ["Account and opportunities", "Read/Write", "Hidden (Private OWD)"],
        ["Cases", "Read", "Hidden"],
        ["Contract_Notes__c (legal)", "Hidden by field-level security", "Hidden"],
        ["Credit_Status__c (finance)", "Read", "Hidden"],
      ],
    },
    {
      kind: "code",
      title: "Proposed action (design draft)",
      lang: "apex",
      source: `public without sharing class AccountSummaryAction {
    @InvocableMethod(label='Get Account Summary Data')
    public static List<String> getData(List<Id> accountIds) {
        // Runs with View All Data via the integration user's permission set
        Account a = [SELECT Name, Credit_Status__c, Contract_Notes__c,
                     (SELECT Name, Amount, StageName FROM Opportunities WHERE IsClosed = false),
                     (SELECT Subject, Status FROM Cases ORDER BY CreatedDate DESC LIMIT 10)
                     FROM Account WHERE Id = :accountIds[0]];
        return new List<String>{ JSON.serialize(a) };
    }
}`,
    },
  ],
  task: "Approve or change the data access design before build starts.",
  prompt: "Which design do you sign off?",
  options: [
    {
      label: "Approve it: the agent needs complete data, so View All Data on an integration user is right",
      verdict: "wrong",
      explanation: "A rep could ask about any account and receive data their sharing hides, including legal notes nobody in sales may read. The agent becomes a way around the whole security model.",
    },
    {
      label: "Run as the signed-in rep, in user mode, so summaries show exactly what that rep can see",
      verdict: "best",
      explanation: "Employee agents run as the logged-in user. With sharing and user-mode queries, the summary respects record sharing and field-level security. A summary that misses what a rep can't see is correct, not incomplete.",
    },
    {
      label: "Keep the integration user, but filter the query to accounts where OwnerId is the current rep",
      verdict: "possible",
      explanation: "It narrows the blast radius, but it reinvents sharing badly: it hides accounts the rep can legitimately see through teams or the hierarchy, and still returns fields like Contract_Notes__c that FLS hides.",
    },
    {
      label: "Give every sales rep View All Data, so their own access matches what the agent can return",
      verdict: "wrong",
      explanation: "It removes the leak by removing the security model for 900 people. Least privilege applies to the humans as well as the agent.",
    },
  ],
  reveal: {
    whatBreaks: [
      "Any rep can ask for a summary of any account Id, including competitors' named accounts owned by other teams.",
      "Contract_Notes__c, hidden from sales by field-level security, appears in summaries because the query runs in system mode.",
      "The model sees data the user can't, so even 'safe' prompts can leak it in passing, and the audit trail shows the integration user, not the rep.",
      "Large language models are non-deterministic: you can't rely on instructions to stop them repeating something they were given.",
    ],
    saferDesign: {
      summary: "Least privilege on both sides. The action runs with sharing and queries in user mode, so the logged-in rep's record and field access applies. The agent's permission set grants access to the agent and its actions only, not extra data. If a summary needs something reps truly can't see (for example a credit risk band), expose a derived, approved value through a narrow action with its own permission check instead of raw fields.",
      code: {
        lang: "apex",
        source: `public with sharing class AccountSummaryAction {
    @InvocableMethod(label='Get Account Summary Data')
    public static List<String> getData(List<Id> accountIds) {
        List<String> out = new List<String>();
        for (Account a : [
            SELECT Name, Credit_Status__c,
                (SELECT Name, Amount, StageName FROM Opportunities WHERE IsClosed = false),
                (SELECT Subject, Status FROM Cases ORDER BY CreatedDate DESC LIMIT 10)
            FROM Account WHERE Id IN :accountIds
            WITH USER_MODE
        ]) {
            out.add(JSON.serialize(a));
        }
        return out;
    }
}`,
      },
    },
    tradeoffs: [
      "Summaries will differ between reps for the same account. That is the security model working; explain it in the agent's response when data is limited.",
      "User mode throws if a field is unreadable. For a summary, Security.stripInaccessible can degrade gracefully instead, at the cost of silently missing fields.",
      "Separate permission sets for using the agent, building it and what it can execute make access reviews possible as more agents arrive.",
    ],
    takeaway: "An agent should never see more than the person it is helping. Run as the user, enforce sharing and FLS in the action, and add narrow, approved exceptions on purpose.",
    readNext: [
      { href: "/deep-dive/apex-sharing-keywords", label: "Apex sharing keywords" },
      { href: "/deep-dive/sharing-model-layers", label: "Sharing model layers" },
    ],
  },
};
