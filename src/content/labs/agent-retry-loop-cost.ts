import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "agent-retry-loop-cost",
  context: `Monday 09:20. GlobalMart's order-status agent is slow: average reply time went from 4 seconds to 31, many chats time out, and the AI usage bill for the weekend is six times normal.

Nothing was deployed. On Friday the warehouse system renumbered orders from \`GM-55102\` to \`GM-055102\`, and Salesforce now stores the new format. Customers' confirmation emails still show the old one. You open a slow session in Agentforce Observability.`,
  evidence: [
    {
      kind: "steps",
      title: "Session trace (one customer question: \"Where is order GM-55102?\")",
      steps: [
        "Action: Get Order Status (orderNumber: GM-55102) → \"Error: something went wrong\"",
        "Action: Get Order Status (orderNumber: GM55102) → \"Error: something went wrong\"",
        "Action: Get Order Status (orderNumber: 55102) → \"Error: something went wrong\"",
        "Action: Get Order Status (orderNumber: gm-55102) → \"Error: something went wrong\"",
        "… 7 more calls with other variations …",
        "Session timed out",
      ],
    },
    {
      kind: "code",
      title: "Get Order Status (Apex action)",
      lang: "apex",
      source: `@InvocableMethod(label='Get Order Status')
public static List<String> run(List<String> orderNumbers) {
  try {
    Order__c o = [SELECT Status__c FROM Order__c WHERE Name = :orderNumbers[0]];
    return new List<String>{ o.Status__c };
  } catch (Exception e) {
    return new List<String>{ 'Error: something went wrong' };
  }
}`,
    },
  ],
  task: "Bring reply times and cost back to normal today, and stop it happening again.",
  prompt: "What do you change?",
  options: [
    {
      label: "Return a clear not-found result, cap the agent's retries per turn, and hand off after repeated failures",
      verdict: "best",
      explanation: "A vague error makes the model guess and retry. A structured 'not found' (with the format expected) lets it ask the customer, a retry cap bounds cost, and a handoff keeps the customer served. Then fix the lookup for the new format.",
    },
    {
      label: "Switch the agent to a larger, smarter model so it gives up sooner on hopeless lookups",
      verdict: "wrong",
      explanation: "A bigger model costs more per call and still can't tell 'not found' from a crash when the action hides it. The action's contract is the problem.",
    },
    {
      label: "Normalise order numbers in the action so both GM-55102 and GM-055102 find the order",
      verdict: "possible",
      explanation: "This fixes today's trigger and should be done, but the next unexpected input will loop again. The vague error and the missing retry cap are the root cause.",
    },
    {
      label: "Raise the session timeout from 2 to 10 minutes so customers stop seeing timeouts in the chat",
      verdict: "wrong",
      explanation: "Longer sessions let the loop run longer, multiplying cost while the customer waits.",
    },
  ],
  reveal: {
    whatBreaks: [
      "Any action that hides why it failed. The model can't tell 'not found' from 'system down', so it keeps trying variations.",
      "Every retry adds a model call and an action call, so cost and latency grow with each failure, at exactly the moment something is wrong.",
      "Catch-all exception handlers also hide real outages from monitoring.",
    ],
    saferDesign: {
      summary: "Give actions typed outputs: status (FOUND, NOT_FOUND, ERROR), a message the agent can repeat, and the expected format. Instruct the subagent to ask the customer to confirm the number on NOT_FOUND, and route to a human after two failed lookups. Alert in Observability when average actions per session or latency jump.",
      code: {
        lang: "apex",
        source: `public class Result {
  @InvocableVariable public String outcome;   // FOUND | NOT_FOUND | ERROR
  @InvocableVariable public String status;
  @InvocableVariable public String hint;      // e.g. "Order numbers look like GM-055102"
}`,
      },
    },
    tradeoffs: [
      "Structured outputs mean more design per action, but they make agent behaviour testable.",
      "Hard retry caps occasionally hand off a chat that one more try would have solved. That's cheaper than loops.",
      "Upstream format changes (like the warehouse's) belong in the change process for every system that reads them.",
    ],
    takeaway: "Agents retry what they don't understand. Clear failure outputs, retry caps and handoffs keep cost and latency bounded.",
    readNext: [
      { href: "/deep-dive/agentforce-topics-and-actions", label: "Agentforce subagents and actions" },
      { href: "/deep-dive/incident-response-process", label: "Incident response process" },
    ],
  },
};
