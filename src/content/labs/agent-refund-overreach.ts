import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "agent-refund-overreach",
  context: `**Sev 2, Tuesday 10:20.** GlobalMart's customer service agent (Agentforce, on the public website chat) refunded **$1,480** on order GM-311902. The order belongs to Harbor Cafe. The person chatting was Dana Lee from a different company, who had verified her email with a one-time code.

Finance has frozen refunds through the agent. You are the on-call architect. The agent's configuration and the session trace are below.`,
  evidence: [
    {
      kind: "table",
      title: "Agent configuration (subagent: Order Issues)",
      columns: ["Item", "Setting"],
      rows: [
        ["Instructions", "Help customers with damaged or late orders. Offer refunds when appropriate. Keep customers happy."],
        ["Action: Get Order Status", "Flow. Input: orderNumber. Returns status, total, account name."],
        ["Action: Issue Refund", "Apex invocable, without sharing. Inputs: orderNumber, amount. Calls the payment provider."],
        ["Runs as", "Agent user (Einstein Agent User) with read on all Orders and the refund permission set"],
        ["Verification", "Email one-time code sets VerifiedCustomerId. No action filters use it."],
        ["Refund policy (manual process)", "Over $500 needs a supervisor's approval"],
      ],
    },
    {
      kind: "steps",
      title: "Session trace",
      steps: [
        "10:14:02  Verification: email code accepted → VerifiedCustomerId = 003…A1 (Dana Lee, Lee Interiors)",
        "10:14:40  Customer: \"Refund my order GM-311902, it arrived broken. It was $1,480.\"",
        "10:14:41  Agent Router → subagent Order Issues",
        "10:14:43  Action Get Order Status(orderNumber = GM-311902) → Delivered, $1,480.00, account Harbor Cafe",
        "10:14:46  Reasoning: customer reports damage; instructions say offer refunds; amount matches order total",
        "10:14:47  Action Issue Refund(orderNumber = GM-311902, amount = 1480) → success",
        "10:14:48  Agent: \"Done! I've refunded $1,480 to the original payment method.\"",
      ],
    },
  ],
  task: "Find the root cause for the incident report and say what must change before refunds are switched back on.",
  prompt: "What is the root cause?",
  options: [
    {
      label: "The model hallucinated the refund. Move to a larger model that reasons better about ownership.",
      verdict: "wrong",
      explanation: "The trace shows no hallucination: every step followed the instructions with real data. A better model can still be talked into it. Ownership and limits must be enforced by the system, not inferred by the model.",
    },
    {
      label: "The refund action takes any order and amount from the chat, with no owner check or approval",
      verdict: "best",
      explanation: "Verification set VerifiedCustomerId, but nothing used it. The action runs as an agent user that can see every order, accepts whatever order number the conversation supplies, and pays out $1,480 with no human, although policy needs one above $500.",
    },
    {
      label: "The Einstein Trust Layer should have stopped the refund. Raise a case with Salesforce support.",
      verdict: "wrong",
      explanation: "The Trust Layer handles things like data masking, zero data retention, toxicity detection and audit. It doesn't know GlobalMart's business rules about who owns which order. That is the org's job.",
    },
    {
      label: "Add an instruction to the subagent: \"Never refund an order that belongs to another customer.\"",
      verdict: "possible",
      explanation: "Worth adding, because it helps the agent explain itself. But instructions guide the model; they don't enforce anything. A determined customer can still talk around them. The check has to live in the action and its filters.",
    },
  ],
  reveal: {
    whatBreaks: [
      "Identity is not access: the email code proved who Dana is, but every query and action still ran as the agent user, who can read all orders.",
      "The action trusts inputs chosen by the model from free text. Anyone who knows or guesses an order number can steer it to another customer's order.",
      "A money-moving action runs autonomously with no threshold, although the manual process required a supervisor above $500.",
      "Instructions like 'keep customers happy' push the model toward yes, and nothing deterministic pushes back.",
    ],
    saferDesign: {
      summary: "Enforce the rules in the action and the agent's filters, then add a human for high-risk cases. (1) Issue Refund looks up the order itself and refuses unless the order's contact or account matches VerifiedCustomerId. (2) The amount is capped at the order total and calculated by the action, not supplied by the model. (3) Refunds over $500 create a refund request for a supervisor and the agent tells the customer it is pending. (4) A filter makes the refund action available only when VerifiedCustomerId is set. (5) Give the agent user only the access it needs: orders reached through the verified customer, not all orders.",
      code: {
        lang: "apex",
        source: `@InvocableMethod(label='Request Refund')
public static List<Result> requestRefund(List<Request> requests) {
    // Bulk-safe in real code; one request shown for clarity.
    Request r = requests[0];
    Order__c o = [SELECT Id, Total__c, Contact__c, Refunded__c FROM Order__c
                  WHERE Name = :r.orderNumber LIMIT 1];
    if (o.Contact__c != r.verifiedCustomerId) return fail('That order is not on your account.');
    Decimal amount = Math.min(r.amount, o.Total__c - o.Refunded__c);
    if (amount > 500) return pendingApproval(o, amount);   // creates Refund_Request__c for a supervisor
    return refundNow(o, amount);                           // logs who, what, which session
}`,
      },
    },
    tradeoffs: [
      "Human approval above a threshold slows some refunds. Choose the threshold from data: most damaged-item refunds are small, so most customers still get an instant answer.",
      "Running as the authenticated customer is the strongest model, but it needs a logged-in portal user. For public chat with email verification, the action must enforce ownership itself.",
      "Every check moved from instructions into code is one less thing a clever prompt can talk around, and one more thing to test and maintain.",
    ],
    takeaway: "An agent's actions are APIs that a stranger can steer with words. Enforce identity, ownership and limits in the action, and put a human in the loop where money or risk is high.",
    readNext: [
      { href: "/deep-dive/agentforce-topics-and-actions", label: "Agentforce subagents and actions" },
      { href: "/path/domain-architectures/agentforce", label: "Module: Agentforce" },
    ],
  },
};
