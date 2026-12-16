import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "agent-latency-cost-budget",
  context: `GlobalMart's order agent works, but it's slow and expensive. Median reply time is 11 seconds and the monthly AI bill is three times the business case. 70% of chats are one question: "where is my order?".

The steering committee asks you, as solution architect, to bring median reply time under 4 seconds and cost within budget, without making answers worse.`,
  evidence: [
    {
      kind: "steps",
      title: "Typical 'where is my order?' session",
      steps: [
        "Agent Router reads all 9 subagents' descriptions → Order Status",
        "Action: Get Customer 360 (returns 180 fields: orders, cases, loyalty, marketing preferences)",
        "Action: Get Order Status → full order JSON (14 KB) with every line and warehouse event",
        "Model writes a reply from about 9,000 tokens of context",
      ],
    },
    {
      kind: "table",
      title: "Where the time goes (median)",
      columns: ["Step", "Time"],
      rows: [
        ["Routing", "1.6 s"],
        ["Get Customer 360", "3.9 s"],
        ["Get Order Status", "1.4 s"],
        ["Final model response", "4.1 s"],
      ],
    },
  ],
  task: "Hit the 4-second target and the budget.",
  prompt: "Which design change do you lead with?",
  options: [
    {
      label: "Return only the fields needed, drop the Customer 360 call and script the order status path",
      verdict: "best",
      explanation: "Most time and tokens go on data the answer never uses. A narrow action that returns status, carrier and ETA, run as a scripted step for this common path, cuts calls, context and latency together.",
    },
    {
      label: "Move to the largest available model so it reads the 9,000 tokens faster and makes fewer mistakes",
      verdict: "wrong",
      explanation: "Larger models are usually slower and cost more per token. The problem is how much context you send, not how well it's read.",
    },
    {
      label: "Cache the Customer 360 response for each customer for 24 hours to skip the slow call",
      verdict: "possible",
      explanation: "Caching cuts some latency, but the agent still sends 180 unneeded fields to the model on every turn, so cost barely moves, and order status could be a day stale.",
    },
    {
      label: "Show a typing indicator and a 'checking your order' message so the wait feels shorter",
      verdict: "wrong",
      explanation: "Good UX, but it changes neither the 11 seconds nor the bill.",
    },
  ],
  reveal: {
    whatBreaks: [
      "Wide 'get everything' actions: every field returned becomes tokens the model reads, on every turn, for every customer.",
      "Sending marketing preferences and case history to answer an order question also widens what can leak in a reply.",
      "Many overlapping subagents make routing slower and less accurate.",
    ],
    saferDesign: {
      summary: "Design actions per question: Get Order Status returns status, carrier, tracking link and ETA, filtered by VerifiedCustomerId. Handle the top path with Agent Script so it runs as fixed steps with one short model response. Merge overlapping subagents. Set budgets per session (tokens, actions, seconds) and track them in Agentforce Observability next to resolution rate.",
    },
    tradeoffs: [
      "Narrow actions mean more actions to build and maintain, one per question type.",
      "Deterministic paths are less flexible; keep the open-ended path for unusual questions.",
      "Least data is also least privilege: the cost fix and the security fix are the same change.",
    ],
    takeaway: "Agent cost and latency come mostly from context. Return only what the answer needs, and script the common paths.",
    readNext: [
      { href: "/deep-dive/agentforce-topics-and-actions", label: "Agentforce subagents and actions" },
      { href: "/deep-dive/non-functional-requirements", label: "Non-functional requirements" },
    ],
  },
};
