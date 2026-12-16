import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "share-strategic-accounts",
  context: `GlobalMart's Account sharing default is **Private**: reps see only the accounts they own, plus whatever their role hierarchy and sharing rules add. The East and West sales teams each sit under their own regional manager in the role hierarchy.

West has just won a contract to supply East's biggest customers on the west coast. The West sales manager writes: "My reps need to **see** East's strategic accounts, the ones with **Strategic** ticked. Just give them access to everything, it's quicker."`,
  mentalModel: [
    {
      title: "1. Two questions, always in this order",
      body: "**Object access**: can this user read Accounts at all? That comes from the profile and permission sets. **Record access**: which Account records? That comes from the sharing model. A user needs both.",
    },
    {
      title: "2. Start closed, then open up",
      body: "The **org-wide default** (OWD) is the baseline for everyone. Each layer after it can only **add** access: role hierarchy (managers see their team's records), sharing rules, teams and manual sharing. Nothing in sharing takes access away.",
    },
    {
      title: "3. Sharing rules open a slice",
      body: "An **owner-based** rule shares records owned by one group with another. A **criteria-based** rule shares records whose fields match a condition, such as `Strategic__c = true`, whoever owns them. Both can grant Read Only or Read/Write.",
    },
    {
      title: "4. 'View All' skips the sharing model",
      body: "**View All** on an object, or **View All Data**, bypasses record sharing completely. It is meant for admins and integrations, not for teams that need a slice.",
    },
  ],
  evidence: [
    {
      kind: "table",
      title: "Current Account sharing settings",
      columns: ["Setting", "Value"],
      rows: [
        ["Org-wide default (internal)", "Private"],
        ["Grant access using hierarchies", "On"],
        ["Sharing rules", "None"],
        ["West Sales Rep profile: Account", "Read, Create, Edit"],
      ],
    },
    {
      kind: "text",
      title: "How many records",
      body: "GlobalMart has 48,000 accounts. 310 have Strategic ticked, and East owns 260 of those.",
    },
  ],
  task: "Give the West reps read access to East's strategic accounts, and nothing more.",
  prompt: "What do you set up?",
  options: [
    {
      label: "Give the West Sales Rep profile View All on the Account object",
      verdict: "wrong",
      explanation: "View All skips sharing, so West reps would see all 48,000 accounts, including East's non-strategic ones and every future account. It solves a 260-record need by removing the whole sharing model for that team.",
    },
    {
      label: "Change the Account org-wide default to Public Read Only",
      verdict: "wrong",
      explanation: "Every internal user would see every account. The baseline exists to keep the default closed, and changing it affects the whole company and triggers a sharing recalculation.",
    },
    {
      label: "Criteria-based sharing rule: Strategic = true, to West Sales and subordinates, Read Only",
      verdict: "best",
      explanation: "It opens exactly the slice asked for: strategic accounts, to the West team, read only. It also keeps working as accounts are ticked or unticked, with no manual upkeep.",
    },
    {
      label: "Ask East reps to share each strategic account by hand with the West reps they work alongside",
      verdict: "possible",
      explanation: "Manual sharing grants the right access, but 260 records by hand is slow, gets forgotten for new accounts, and is lost when the owner changes. Use it for exceptions, not a standing rule.",
    },
  ],
  reveal: {
    whatBreaks: [
      "View All: the first time someone asks why a West rep exported East's whole customer list. Audits flag object-level View All on sales profiles.",
      "Public Read Only: every internal user, including contractors and support, sees every account, and the change runs a recalculation across 48,000 records.",
      "Manual sharing: works on day one, then new strategic accounts are missed and ownership changes silently remove access.",
    ],
    saferDesign: {
      summary: "Setup → Sharing Settings → Account Sharing Rules → New. Based on criteria: Strategic__c equals True. Share with: Roles and Subordinates: West Sales Manager. Access: Read Only. Opportunities and Cases stay Private unless asked for separately. Check it with a West rep: open one strategic and one non-strategic East account.",
    },
    tradeoffs: [
      "Criteria-based rules recalculate when the field changes, so who can tick Strategic matters: restrict that field with field-level security.",
      "Each object allows a limited number of criteria-based rules. Prefer a few broad, well-named rules over many narrow ones.",
      "If West later needs to edit, change the rule to Read/Write instead of adding a second path to the same records.",
    ],
    takeaway: "Object access says what kind of records; sharing says which ones. Open the smallest slice that meets the need, with a rule rather than a bypass.",
    readNext: [
      { href: "/deep-dive/sharing-model-layers", label: "Sharing model layers" },
      { href: "/deep-dive/profiles-vs-permission-sets", label: "Profiles vs permission sets" },
    ],
  },
};
