import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "agent-handoff-lost-context",
  context: `GlobalMart's service agent handles order questions in web chat and hands off to a human when it can't help. Handoffs work: about 18% of chats reach the Order Support queue.

But CSAT for handed-off chats is 2.1 out of 5, and the average handle time for those chats is 9 minutes. Customers' most common complaint: "I had to explain everything again, and prove who I was twice."`,
  evidence: [
    {
      kind: "steps",
      title: "Handoff today",
      steps: [
        "Agent verifies the customer (email + order number) and stores VerifiedCustomerId",
        "Agent tries two actions, both fail (order is split across two shipments)",
        "Agent: \"Let me connect you with a colleague.\" → Omni-Channel routes the Messaging session to Order Support",
        "Human rep sees: customer's chat name, no Contact linked, no summary",
        "Rep: \"Hi! Can I have your email and order number please?\"",
      ],
    },
    {
      kind: "table",
      title: "Handoff data",
      columns: ["Field on the routed session", "Filled?"],
      rows: [
        ["Contact", "No"],
        ["Order", "No"],
        ["Reason for escalation", "No"],
        ["Conversation transcript", "Yes, if the rep scrolls up"],
      ],
    },
  ],
  task: "Make handoffs feel like one conversation, without weakening identity checks.",
  prompt: "What do you change?",
  options: [
    {
      label: "Route handed-off chats to senior reps only, so the hard ones reach people who can solve them faster",
      verdict: "wrong",
      explanation: "Senior reps still start with nothing and still re-verify. Skill matters less than context here.",
    },
    {
      label: "Pass the verified Contact, order, summary and escalation reason to the rep with the routed chat",
      verdict: "best",
      explanation: "The rep starts where the agent stopped: who the customer is (already verified), which order, what was tried and why it escalated. Routing can also use the reason to pick the right queue.",
    },
    {
      label: "Let the agent try harder before handing off, so fewer chats need a human at all",
      verdict: "wrong",
      explanation: "Delaying handoff adds frustration and cost; this order genuinely needed a person. The handoff itself is broken.",
    },
    {
      label: "Train reps to read the whole transcript before greeting the customer in every handed-off chat",
      verdict: "possible",
      explanation: "It helps, but reading a long transcript is slow, the identity isn't linked to the session, and reps under pressure will skip it.",
    },
  ],
  reveal: {
    whatBreaks: [
      "Every handoff where the verified identity lives only in the agent's session variables and never reaches the record the rep sees.",
      "Re-verification by a human after the agent verified doubles effort, and inconsistent checks make social engineering easier, not harder.",
      "Without an escalation reason, nobody can measure why handoffs happen or improve the agent.",
    ],
    saferDesign: {
      summary: "At handoff, write the verified Contact and Order onto the Messaging session (or case), plus an agent-written summary and a reason code from a fixed list. Route on the reason (for example split shipments to the logistics queue). Show the summary at the top of the rep's console. Report on reason codes weekly to decide which actions to build next.",
    },
    tradeoffs: [
      "The agent-written summary can be wrong; show it as 'AI summary' with the transcript one click away.",
      "Trusting the agent's verification means its verification steps must be as strong as a human's, and tested.",
      "Reason codes need a short, fixed list, or they become free text nobody reports on.",
    ],
    takeaway: "A handoff is part of the conversation. Pass identity, context and the reason, so humans start where the agent stopped.",
    readNext: [
      { href: "/deep-dive/omni-channel-routing", label: "Omni-Channel routing" },
      { href: "/labs/agent-silent-escalation-postmortem", label: "Lab: the agent that stopped escalating" },
    ],
  },
};
