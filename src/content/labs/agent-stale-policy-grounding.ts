import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "agent-stale-policy-grounding",
  context: `On 1 November GlobalMart shortened its return window from 60 days to 30. Knowledge was updated the same day. Three weeks later, the service agent is still telling some customers they have 60 days, and the stores are honouring it because "the website chat said so".

The agent answers policy questions by retrieving content from its grounding sources. You're the Service Cloud architect.`,
  evidence: [
    {
      kind: "table",
      title: "What the agent retrieves from",
      columns: ["Source", "Content", "Last changed"],
      rows: [
        ["Knowledge (published articles)", "Returns policy v3: 30 days", "1 Nov"],
        ["Knowledge (archived articles)", "Returns policy v2: 60 days", "Mar"],
        ["Uploaded file: Customer_Handbook_2025.pdf", "\"…returns accepted within 60 days…\"", "Jan"],
        ["Uploaded file: Store_FAQ.docx", "No returns content", "Jun"],
      ],
    },
    {
      kind: "steps",
      title: "Session trace (customer asks: can I return a desk I bought 45 days ago?)",
      steps: [
        "Agent Router → subagent: Returns",
        "Retriever returns 3 chunks: Handbook 2025 (score 0.91), Policy v2 archived (0.88), Policy v3 (0.86)",
        "Response: \"Yes, you're within our 60-day return window.\"",
      ],
    },
  ],
  task: "Make the agent give the current policy, and keep it current after future policy changes.",
  prompt: "Which change fixes the root cause?",
  options: [
    {
      label: "Add an instruction to the Returns subagent: \"The return window is 30 days\"",
      verdict: "possible",
      explanation: "It fixes this one fact quickly, and is a reasonable stopgap. But the agent still retrieves the old sources for every other policy, and the instruction becomes the next stale fact.",
    },
    {
      label: "Lower the model temperature so the agent stops making up return windows",
      verdict: "wrong",
      explanation: "The agent didn't make anything up: it accurately repeated old content it was given. Temperature doesn't change what's retrieved.",
    },
    {
      label: "Increase the number of retrieved chunks from 3 to 10 so the newest policy is always included",
      verdict: "wrong",
      explanation: "More chunks means more conflicting content in the prompt, and nothing tells the model which is current.",
    },
    {
      label: "Ground only on current published content, retire the old sources and give each policy an owner",
      verdict: "best",
      explanation: "The agent is only as current as its sources. Limiting retrieval to published articles, retiring superseded files and making policy changes include the agent's sources fixes this and the next change.",
    },
  ],
  reveal: {
    whatBreaks: [
      "Any time two versions of the truth are retrievable: the model picks whichever chunk scores highest, not whichever is newest.",
      "Uploaded files have no lifecycle: nobody unpublishes a PDF when the policy changes.",
      "The answer sounds confident and is grounded, so it passes a quick review and customers screenshot it.",
    ],
    saferDesign: {
      summary: "Retrieve only from published Knowledge (filter by publish status and, where useful, article type or channel). Remove superseded files from the data library. Add 'update agent sources and rerun agent tests' to the policy change checklist, with Testing Center cases for each key policy fact. Show the source article in the response so agents and customers can check it.",
    },
    tradeoffs: [
      "Fewer sources means some questions get 'I don't know' instead of an answer from an old file. That's the right failure.",
      "Content governance is people work (owners, review dates), not configuration.",
      "Instructions are fine for small stable facts; policies that change belong in governed content.",
    ],
    takeaway: "Grounded doesn't mean correct. An agent repeats whatever its sources say, so govern the sources like code.",
    readNext: [
      { href: "/deep-dive/agentforce-topics-and-actions", label: "Agentforce subagents and actions" },
      { href: "/deep-dive/omni-channel-routing", label: "Omni-Channel routing" },
    ],
  },
};
