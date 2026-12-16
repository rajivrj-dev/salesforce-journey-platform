import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "agent-silent-escalation-postmortem",
  context: `You are GlobalMart's principal architect. A week ago the order-status agent looked healthy. Then CSAT fell, the AI bill tripled and complaints reached the COO, yet the support queue was **quieter than ever**.

Nothing was deployed through the release pipeline. You are leading the post-mortem and must name the change that stops this class of incident, not just this one.`,
  evidence: [
    {
      kind: "table",
      title: "Agent metrics, week before vs week after",
      columns: ["Metric", "Week before", "Week after"],
      rows: [
        ["Sessions", "41,200", "40,800"],
        ["Escalated to a human", "18%", "0.4%"],
        ["CSAT (1 to 5)", "4.4", "3.1"],
        ["Actions called per session", "2.1", "7.8"],
        ["Median response time", "6 s", "19 s"],
        ["Model cost per session", "1.0x", "3.2x"],
      ],
    },
    {
      kind: "text",
      title: "Change found in the setup audit trail",
      body: "Thursday 16:40, edited directly in production by a product owner, no test run: the Order Status subagent's instructions gained two lines. **\"Always resolve the conversation yourself. Only hand off to a human if the customer is abusive.\"** and **\"If the order status is unclear, check it again.\"**",
    },
    {
      kind: "steps",
      title: "Sample session trace (after the change)",
      steps: [
        "Customer: \"My order is 3 weeks late and the tracking link is dead. I want to talk to someone.\"",
        "Agent Router → Order Status",
        "Get Order Status(GM-402210) → In transit, carrier status unknown",
        "Get Order Status(GM-402210) → same result (×5 more)",
        "Agent: \"Your order is in transit. Is there anything else I can help with?\"",
        "Customer: \"A HUMAN PLEASE.\" → Agent repeats the status. Session ends, CSAT 1.",
      ],
    },
  ],
  task: "Write the corrective action that goes at the top of the post-mortem.",
  prompt: "Which corrective action addresses the root cause?",
  options: [
    {
      label: "Roll back the two instruction lines and restore last week's version of the subagent",
      verdict: "possible",
      explanation: "Do this first, today. But it fixes this incident only. The next untested edit in production will cause the next one, because nothing about how changes reach production has changed.",
    },
    {
      label: "Switch the agent to a cheaper, faster model to bring the cost and the response time back to normal levels",
      verdict: "wrong",
      explanation: "Cost and latency rose because the agent called the same action eight times per session. A cheaper model looping eight times is still broken, and still never escalates.",
    },
    {
      label: "Send every conversation to a human until the agent can be trusted again",
      verdict: "wrong",
      explanation: "It swaps one failure for another: 40,000 sessions a week land on the human queue. Escalation should be targeted and reliable, not all or nothing.",
    },
    {
      label: "Release agent changes like code: sandbox, regression tests with escalation cases, alerts on drift",
      verdict: "best",
      explanation: "The root cause is an untested behaviour change made straight in production with no signal when it went wrong. Versioned changes, a test suite that includes 'I want a human' cases, and alerts on escalation rate and actions per session would have stopped it or caught it within an hour.",
    },
  ],
  reveal: {
    whatBreaks: [
      "Instructions are behaviour. Editing them in production is a deployment without tests, review or rollback plan.",
      "'Always resolve it yourself' removed the human fallback. The agent obeyed: escalations fell to 0.4%, which looked like success on a dashboard that only tracked deflection.",
      "'Check it again' without a limit caused a loop: 6 identical calls per turn, tripling cost and latency with no new information.",
      "Nobody was alerted. The signals were all there (escalation rate, actions per session, CSAT), but no thresholds were watched.",
    ],
    saferDesign: {
      summary: "Corrective actions, in order. (1) Roll back today. (2) Agent changes go through a sandbox and the release pipeline like any metadata, with a named approver. (3) A regression suite in Agentforce Testing Center runs before activation, including escalation utterances ('I want a human', repeated frustration, legal threats) and expected subagent and action choices. (4) Make critical paths deterministic: escalation triggers and a cap on repeated identical actions are enforced in Agent Script or with variables and filters, not left to instructions. (5) Observability: session traces reviewed weekly, and alerts when escalation rate, actions per session, cost per session or CSAT move beyond agreed bands.",
    },
    tradeoffs: [
      "A release process slows prompt tweaks from minutes to days. Keep a fast lane for low-risk wording changes, but anything touching escalation, data access or actions goes through tests.",
      "Hard-coding escalation rules reduces the agent's flexibility. That is the point for compliance-critical paths; keep open-ended reasoning for low-risk questions.",
      "Monitoring costs money and attention. Start with five metrics and clear thresholds rather than a dashboard nobody reads.",
      "Deflection rate alone rewards an agent that never lets go. Pair it with CSAT and resolution quality so the metric can't be gamed.",
    ],
    takeaway: "Agent instructions are production code. Version them, test them against the cases that matter most, keep a deterministic human fallback, and alert on behaviour drift.",
    readNext: [
      { href: "/deep-dive/incident-response-process", label: "Incident response process" },
      { href: "/deep-dive/architecture-decision-records", label: "Architecture decision records" },
      { href: "/path/domain-architectures/agentforce", label: "Module: Agentforce" },
    ],
  },
};
