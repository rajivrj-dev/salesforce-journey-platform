import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "regional-dashboard-running-user",
  context: `You built GlobalMart's Monday sales dashboard. Sharing is Private for Opportunities, so each regional director should only see their own region. In the demo it looked perfect.

On Monday the West director messages: "Why can I see East's pipeline? I shouldn't." The East director says the same about West. The underlying report, opened directly, shows each of them only their own region.`,
  mentalModel: [
    {
      title: "1. Reports run as you",
      body: "When you open a **report**, Salesforce runs it as you: it shows only records you can see through sharing.",
    },
    {
      title: "2. Dashboards run as someone",
      body: "A **dashboard** has a **running user**. Everyone who views it sees the data that running user can see, not their own.",
    },
    {
      title: "3. Two kinds of running user",
      body: "A dashboard can run as a **specific user** (everyone sees that person's view) or as **the dashboard viewer** (a dynamic dashboard: each person sees their own data).",
    },
    {
      title: "4. Check who it runs as",
      body: "Whenever a dashboard shows more than someone should see, check the running user first. If it's the VP or an admin, every viewer sees what the VP sees.",
    },
  ],
  evidence: [
    {
      kind: "table",
      title: "Dashboard properties",
      columns: ["Setting", "Value"],
      rows: [
        ["Folder shared with", "Regional Directors (public group)"],
        ["View dashboard as", "Me (the admin who built it)"],
        ["Let dashboard viewers choose whom they view the dashboard as", "Off"],
      ],
    },
    {
      kind: "text",
      title: "Admin's profile",
      body: "System Administrator with **View All Data**.",
    },
  ],
  task: "Fix the dashboard so each director sees only their region, without making 6 copies.",
  prompt: "What do you change?",
  options: [
    {
      label: "Move the dashboard to a private folder and share it with each director one at a time",
      verdict: "wrong",
      explanation: "Folder access decides who can open the dashboard, not whose data it shows. They'd still see the admin's view.",
    },
    {
      label: "Make one copy of the dashboard per region, each running as that region's director",
      verdict: "possible",
      explanation: "This works and is sometimes used to stay within dynamic dashboard limits, but six copies means six places to update every time the dashboard changes.",
    },
    {
      label: "Add a filter on Region to each component and ask directors to choose their own region",
      verdict: "wrong",
      explanation: "A filter is a convenience, not security. Any director can change it and see every region, because the data still comes from an admin's view.",
    },
    {
      label: "Set View dashboard as to The dashboard viewer, so it becomes a dynamic dashboard",
      verdict: "best",
      explanation: "A dynamic dashboard runs as whoever is viewing it, so the existing Private sharing applies: each director sees only their region from one dashboard.",
    },
  ],
  reveal: {
    whatBreaks: [
      "Any dashboard running as an admin or executive shows that person's view to every viewer, including people who can't open the underlying records.",
      "The leak is invisible in testing if the builder only tests as themselves.",
      "Drill-down links may still respect the viewer's access, so the dashboard and the report disagree, which confuses users and auditors.",
    ],
    saferDesign: {
      summary: "Set the running user to the dashboard viewer. Test by logging in as two directors from different regions. Keep a rule: dashboards in shared folders never run as an admin.",
    },
    tradeoffs: [
      "Each org edition allows a limited number of dynamic dashboards, and they can't be scheduled to refresh. Plan which dashboards need it.",
      "Dynamic dashboards are slower to load for each viewer, because they run per person.",
      "A shared executive view (running as the VP) is fine when everyone in the folder is allowed to see it.",
    ],
    takeaway: "Reports run as the viewer. Dashboards run as their running user. Check it before you share.",
    readNext: [
      { href: "/deep-dive/dashboard-running-user", label: "Dashboard running user" },
      { href: "/deep-dive/sharing-model-layers", label: "Sharing model layers" },
    ],
  },
};
