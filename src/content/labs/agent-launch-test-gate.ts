import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "agent-launch-test-gate",
  context: `GlobalMart Phase 2 is two weeks from go-live. The headline feature is an order and returns agent on the public website. The project manager's plan says: "UAT: three testers chat with the agent for a day. If they're happy, we launch to all customers on Monday."

As lead architect you own the go-live criteria. The steering committee wants your recommendation tomorrow.`,
  evidence: [
    {
      kind: "table",
      title: "What the agent can do",
      columns: ["Subagent", "Actions", "Risk if wrong"],
      rows: [
        ["Order Status", "Get Order Status", "Low: wrong info"],
        ["Returns", "Check Return Eligibility, Create Return", "Medium: wrong refunds"],
        ["Account", "Update Delivery Address", "High: parcels sent to an attacker"],
      ],
    },
    {
      kind: "text",
      title: "UAT notes so far",
      body: "Testers asked 40 polite, well-formed questions. All answered well. Nobody tried misspelled order numbers, other customers' orders, angry customers, or attempts to change someone else's address.",
    },
  ],
  task: "Set the launch gate for the agent.",
  prompt: "Which go-live plan do you recommend?",
  options: [
    {
      label: "Keep the UAT plan, but extend it to five testers chatting over a full week before launching to everyone",
      verdict: "wrong",
      explanation: "More of the same polite testing finds more of the same. It doesn't test misuse, regressions or scale, and launch is still all-or-nothing.",
    },
    {
      label: "Launch on Monday with a feedback button, and fix problems as customers report them",
      verdict: "wrong",
      explanation: "Customers who get a parcel stolen won't press a feedback button. High-risk actions need to be proven before launch, not after.",
    },
    {
      label: "Gate on a Testing Center suite with adversarial cases, then a staged rollout watched in Observability",
      verdict: "best",
      explanation: "Batch tests make quality measurable and repeatable on every change, including attacks on the address action. A staged rollout (for example 5% of traffic) with clear rollback triggers limits the damage of anything the tests missed.",
    },
    {
      label: "Remove the Update Delivery Address action for launch and add it back after a month of live data",
      verdict: "possible",
      explanation: "Launching without the riskiest action is a sound trade-off. But it doesn't give you a way to know the rest of the agent is good, or to prove the address action is safe later.",
    },
  ],
  reveal: {
    whatBreaks: [
      "Polite testers don't behave like the internet. Misuse, typos and edge cases show up within hours of launch.",
      "Without a saved test suite, every prompt or action change is a new gamble, and regressions go unnoticed.",
      "An all-at-once launch means the first serious bug hits every customer at once.",
    ],
    saferDesign: {
      summary: "Write go-live criteria: a Testing Center suite of a few hundred utterances, with expected subagent, actions and key response facts, including adversarial cases (other customers' orders, address change without verification, injection). Pass thresholds per risk level (100% on the address guardrail tests). Roll out to a small share of traffic, monitor actions per session, handoff rate, errors and CSAT in Agentforce Observability, and have a kill switch that routes chats straight to humans.",
    },
    tradeoffs: [
      "Building the suite costs days, but it pays back on every later change: it is the agent's regression test.",
      "Staged rollouts delay the full launch announcement; agree that with marketing early.",
      "High-risk actions may need deterministic verification (Agent Script, filters on VerifiedCustomerId) rather than better prompts.",
    ],
    takeaway: "Launch an agent like code: a repeatable test suite with adversarial cases, staged rollout, monitoring and a rollback.",
    readNext: [
      { href: "/deep-dive/go-live-cutover-plan", label: "Go-live cutover plan" },
      { href: "/labs/agent-silent-escalation-postmortem", label: "Lab: the agent that stopped escalating" },
    ],
  },
};
