import type { Question } from "./types";

/**
 * Level 4 exam pool: architect decision-making, trade-offs, org strategy and governance. Exam-only.
 * Seed ids use the "s" series (exam-arc-sNNN) so they never collide with questions added on /admin/questions.
 */
export const questions: Question[] = [
  {
    id: "exam-arc-s001",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture"],
    title: "The requirement behind the requirement",
    scenario:
      "The Head of Sales asks for a custom Lightning page that shows every Opportunity field on one screen, \"because reps keep missing things\". Reps already have 140 fields on the layout.",
    prompt: "What should the architect do first?",
    choices: [
      { label: "Find out which decisions reps get wrong, then design for those", correct: true, explanation: "The stated solution hides the real problem. Finding which information drives the missed decisions leads to a better design, often fewer fields." },
      { label: "Build the page as asked, since the business owner signed off the request", correct: false, explanation: "Building the stated solution without understanding the problem usually makes it worse: more fields, more missed information." },
      { label: "Push back and refuse, because 140 fields on one layout is already well beyond best practice", correct: false, explanation: "Refusing without understanding the need damages trust and solves nothing." },
      { label: "Split the fields into five tabs so the page loads faster", correct: false, explanation: "Faster loading doesn't address why reps miss things." },
    ],
    takeaway: "Treat a requested solution as a clue to a problem. Design for the decision the user needs to make.",
  },
  {
    id: "exam-arc-s002",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture", "Flow"],
    title: "Flow or Apex for a complex rule",
    scenario:
      "A discount approval rule has 30 conditions that change every quarter. The admin team maintains it. The developer team proposes Apex for \"performance and testability\". Volume is about 200 Opportunities a day.",
    prompt: "Which option is the strongest architectural choice?",
    choices: [
      { label: "Apex, because code is always more testable than declarative tools", correct: false, explanation: "Flows can be tested too (Flow tests), and the team that changes the rule every quarter is the admin team." },
      { label: "A Flow reading its thresholds from custom metadata", correct: true, explanation: "Low volume, frequent change and an admin owner point to Flow; custom metadata keeps the 30 thresholds editable without redeploying logic." },
      { label: "A formula field that returns the approval route for each record", correct: false, explanation: "A 30-condition formula is unmaintainable and can't drive the approval itself." },
      { label: "Apex now, then rewrite it as a Flow later once the business rule finally stops changing", correct: false, explanation: "That plans a rewrite and puts quarterly changes on the team that doesn't own the rule." },
    ],
    takeaway: "Pick the tool for who changes it and how often, not for habit. Put changing values in custom metadata.",
  },
  {
    id: "exam-arc-s003",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture"],
    title: "Recording a decision",
    scenario:
      "The team chose Platform Events over Change Data Capture for the ERP sync after two weeks of debate. Six months later a new lead asks why, and nobody remembers the reasons.",
    prompt: "What practice would have prevented this?",
    choices: [
      { label: "A Confluence page listing every integration with its endpoint URL", correct: false, explanation: "An inventory says what exists, not why it was chosen." },
      { label: "Detailed comments in the trigger that publishes the events, explaining each line of code", correct: false, explanation: "Code comments explain code, rarely the alternatives that were rejected and the trade-offs behind them." },
      { label: "A short decision record: context, options, choice, consequences", correct: true, explanation: "An ADR keeps the context, the options considered and the trade-offs, so later teams can judge whether the decision still holds." },
      { label: "A recorded video of the final architecture review meeting", correct: false, explanation: "Hard to search and rarely watched. The reasoning needs to be written down briefly." },
    ],
    takeaway: "Write a short ADR for every decision that is expensive to reverse: context, options, decision, consequences.",
  },
  {
    id: "exam-arc-s004",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture"],
    title: "One org or two after an acquisition",
    scenario:
      "GlobalMart buys Fresh2Door. Fresh2Door has its own Salesforce org with 400 users, a different sales process and its own ERP. Leadership wants a single view of shared customers within a year; the two businesses will run separately for at least three years.",
    prompt: "What is the most sensible org strategy for now?",
    choices: [
      { label: "Keep two orgs and share customer data through an integration or Data 360", correct: true, explanation: "Separate processes and ERPs for years favour two orgs; the single-customer-view goal can be met by sharing data, not by merging orgs." },
      { label: "Merge Fresh2Door into GlobalMart's org right away so there is one source of truth", correct: false, explanation: "A merge forces process, security and data-model changes on a business that will run separately, for little gain." },
      { label: "Move both companies into a brand-new third org designed from scratch", correct: false, explanation: "The most expensive and risky option, with no driver that requires it." },
      { label: "Give Fresh2Door users licences in GlobalMart's org and keep their org for history", correct: false, explanation: "Two half-used orgs combine the costs of both approaches." },
    ],
    takeaway: "Merge orgs when processes and data truly converge. A shared customer view can come from integration.",
  },
  {
    id: "exam-arc-s005",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture", "Data Model"],
    title: "Build or buy a feature",
    scenario:
      "Marketing wants e-signature on quotes. A developer estimates 6 weeks to build a custom signing page with a PDF stamp. Several AppExchange e-signature products integrate with Salesforce quotes.",
    prompt: "What should weigh most in the decision?",
    choices: [
      { label: "Whether the developer's estimate is accurate", correct: false, explanation: "Build cost is only part of it. Legal validity and long-term ownership matter more." },
      { label: "Legal validity, audit trail and upkeep versus licence cost", correct: true, explanation: "E-signature needs legally defensible audit trails and ongoing upkeep. Those, against licence cost, decide build versus buy." },
      { label: "Which of the two options the developer team would find more interesting and enjoyable to work on", correct: false, explanation: "Team preference shouldn't drive a compliance-sensitive decision." },
      { label: "Whether the vendor's app uses Lightning Web Components", correct: false, explanation: "A technical detail, secondary to legal and ownership concerns." },
    ],
    takeaway: "Compare total cost of ownership and risk, not only build effort. Commodity, regulated features are usually bought.",
  },
  {
    id: "exam-arc-s006",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture", "Security"],
    title: "Data residency request",
    scenario:
      "A new EU client requires that its customers' personal data is stored in the EU. GlobalMart's org runs on Hyperforce in a US region.",
    prompt: "What should the architect establish first?",
    choices: [
      { label: "Whether encrypting the personal fields with Shield Platform Encryption satisfies the request on its own", correct: false, explanation: "Encryption protects data but doesn't change where it is stored." },
      { label: "How quickly a developer could build an EU copy of the customer object", correct: false, explanation: "Jumping to a build skips the legal and contractual question." },
      { label: "The exact legal requirement, then the options it allows", correct: true, explanation: "Residency requirements vary (storage, processing, support access). Knowing the exact obligation decides between options like a separate EU org or Hyperforce region." },
      { label: "Whether the client would accept a promise not to export the data", correct: false, explanation: "A promise doesn't meet a storage-location requirement." },
    ],
    takeaway: "Clarify the precise compliance obligation before choosing an architecture for it.",
  },
  {
    id: "exam-arc-s007",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture", "DevOps"],
    title: "Technical debt that matters",
    scenario:
      "The org has 61 active flows, 12 triggers on Order, two unused managed packages and 900 custom fields with no description. The team has one sprint for clean-up.",
    prompt: "Which clean-up gives the most value?",
    choices: [
      { label: "Write descriptions for all 900 fields", correct: false, explanation: "Useful, but it doesn't reduce the risk of production failures." },
      { label: "Uninstall the two unused managed packages and remove their leftover fields and permission sets", correct: false, explanation: "Easy and tidy, but low impact compared with the automation risk on Order." },
      { label: "Rename the flows to a consistent naming convention", correct: false, explanation: "Cosmetic. It doesn't change how the automation behaves." },
      { label: "Merge the 12 Order triggers into one ordered handler", correct: true, explanation: "Many triggers on a busy object cause unpredictable order, recursion and limit failures. Consolidating removes the most production risk." },
    ],
    takeaway: "Pay down the debt that causes incidents first: automation on high-volume objects.",
  },
  {
    id: "exam-arc-s008",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture", "Integration"],
    title: "Where should the logic live?",
    scenario:
      "Order pricing rules exist in the ERP. A team proposes copying them into Apex so quotes can be priced inside Salesforce without a callout. The ERP rules change monthly.",
    prompt: "What is the main risk of copying the rules?",
    choices: [
      { label: "Apex runs slower than the ERP's pricing engine", correct: false, explanation: "Speed isn't the core issue; correctness over time is." },
      { label: "The two copies drift apart and quotes stop matching invoices", correct: true, explanation: "Duplicated business logic diverges. With monthly changes, Salesforce quotes would soon disagree with ERP invoices." },
      { label: "Apex can't do decimal arithmetic precisely", correct: false, explanation: "Apex Decimal handles currency precisely." },
      { label: "The ERP vendor's licence probably forbids reading its prices from another system like Salesforce", correct: false, explanation: "An assumption with nothing in the scenario to support it." },
    ],
    takeaway: "Keep each business rule in one system of record. Call it, or sync its results, rather than copying the logic.",
  },
  {
    id: "exam-arc-s009",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture", "Large Data"],
    title: "Designing for growth",
    scenario:
      "A new Shipment__c object will get about 40,000 records a day, each child of an Account. Ten national retail chains own 70% of shipments. Reports run by Account.",
    prompt: "Which risk should the design address up front?",
    choices: [
      { label: "Account data skew: lock contention and slow sharing changes", correct: true, explanation: "Hundreds of thousands of children under a few Accounts creates parent skew: record locks on child saves and slow sharing recalculation." },
      { label: "Running out of custom field limits on Shipment__c", correct: false, explanation: "Not implied by the scenario; the volume and distribution are the warning signs." },
      { label: "Reports being unable to group by Account", correct: false, explanation: "Reports can group by Account; that isn't the risk." },
      { label: "Users needing a new and more expensive licence type before they can see shipment records at all", correct: false, explanation: "Licensing isn't the architectural risk described." },
    ],
    takeaway: "Watch for skew: more than about 10,000 children under one parent or one owner needs a design decision.",
  },
  {
    id: "exam-arc-s010",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture", "Security"],
    title: "Balancing security and usability",
    scenario:
      "Security wants Opportunity OWD set to Private. Sales leadership says reps must see colleagues' deals in their region to avoid double-calling the same customer.",
    prompt: "Which design meets both needs?",
    choices: [
      { label: "Keep OWD Public Read Only and ask reps not to look at other regions", correct: false, explanation: "Policy without enforcement doesn't meet the security requirement." },
      { label: "Private OWD plus regional criteria-based sharing rules", correct: true, explanation: "Private by default satisfies security; region-based sharing rules open just what reps need." },
      { label: "Private OWD and give every rep the View All Data permission", correct: false, explanation: "View All Data defeats the purpose of Private OWD entirely." },
      { label: "Private OWD, and let managers export regional pipeline reports for their reps every week", correct: false, explanation: "Stale exports don't stop double-calling and create data copies outside the org." },
    ],
    takeaway: "Start restrictive, then open access with sharing rules that mirror the business need.",
  },
  {
    id: "exam-arc-s011",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture", "DevOps"],
    title: "Governance that doesn't slow delivery",
    scenario:
      "Three agencies and an internal team all deploy to production. Last quarter, two releases overwrote each other's flow changes. Leadership proposes a monthly architecture board that approves every change.",
    prompt: "What is the better governance model?",
    choices: [
      { label: "The monthly board, since more approval always means fewer incidents", correct: false, explanation: "A monthly gate slows everyone and still doesn't stop teams overwriting each other's metadata." },
      { label: "Let each agency own separate objects so they never touch the same metadata", correct: false, explanation: "Business processes cross objects; strict object ownership isn't realistic." },
      { label: "Give only the internal team production access and route all agency work through them", correct: false, explanation: "Creates a bottleneck without fixing the underlying lack of source control." },
      { label: "One source-controlled pipeline for all, with reviews on shared items", correct: true, explanation: "A single pipeline with version control catches conflicts automatically; review effort goes where the risk is." },
    ],
    takeaway: "Govern through the pipeline: one source of truth for metadata, automated checks, and reviews where risk is high.",
  },
  {
    id: "exam-arc-s012",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture", "Integration"],
    title: "Synchronous or asynchronous",
    scenario:
      "When a rep saves an Order, the system must reserve stock in the warehouse system. The warehouse API answers in 2 to 9 seconds and is down for an hour most Sundays.",
    prompt: "Which pattern fits best?",
    choices: [
      { label: "Save the Order with a Pending status and reserve stock asynchronously with retries", correct: true, explanation: "A slow, sometimes-down API shouldn't block the save. Async with status tracking and retries keeps users working and survives outages." },
      { label: "Call the warehouse synchronously in a before-save trigger and block the save on failure", correct: false, explanation: "Callouts aren't allowed in triggers, and blocking on a slow, unreliable API hurts users." },
      { label: "Reserve stock with a callout from the LWC before the Order is saved", correct: false, explanation: "The reservation and the Order can get out of step if the save fails after the reservation." },
      { label: "Have the warehouse poll Salesforce for new Orders every Sunday", correct: false, explanation: "Weekly polling is far too slow for stock reservation." },
    ],
    takeaway: "Match the pattern to the other system's speed and availability. Unreliable dependencies call for async with clear status.",
  },
  {
    id: "exam-arc-s013",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture"],
    title: "Non-functional requirements",
    scenario:
      "The user stories for a new service console all describe screens and fields. Go-live is in eight weeks. Nobody has asked how many agents will use it at once or how fast pages must load.",
    prompt: "What should the architect add to the requirements?",
    choices: [
      { label: "A list of every field's help text", correct: false, explanation: "Helpful content, but not the missing category of requirement." },
      { label: "Measurable performance, volume, uptime and security targets", correct: true, explanation: "Non-functional requirements (concurrency, load time, data volume, availability, security) shape the design and must be measurable to test." },
      { label: "A colour scheme and branding guide for the console", correct: false, explanation: "Branding isn't what is missing." },
      { label: "A rule that every user story must be estimated at under 3 story points before sprint planning", correct: false, explanation: "A delivery convention, not a requirement about how the system must behave." },
    ],
    takeaway: "Write non-functional requirements as numbers you can test, before the design is fixed.",
  },
  {
    id: "exam-arc-s014",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture", "Data"],
    title: "System of record",
    scenario:
      "Customer addresses can be edited in Salesforce, the e-commerce site and the ERP. Each system overwrites the others nightly, and customers' parcels go to old addresses.",
    prompt: "What is the root architectural fix?",
    choices: [
      { label: "Run the nightly sync twice as often", correct: false, explanation: "More frequent overwrites don't decide which value is right." },
      { label: "Let only Salesforce users edit addresses and lock the other systems", correct: false, explanation: "May be the answer, but only after deciding the system of record; locking blindly may break the web shop." },
      { label: "Add a validation rule that blocks addresses without a postcode", correct: false, explanation: "Data quality helps, but doesn't resolve the conflicting writers." },
      { label: "Make one system the record for addresses; others follow it", correct: true, explanation: "Without a single owner, every sync is a race. Define the master and flow changes through it." },
    ],
    takeaway: "Every important data element needs one system of record and a defined direction of flow.",
  },
  {
    id: "exam-arc-s015",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture", "Security"],
    title: "Licence-driven design",
    scenario:
      "5,000 franchise staff need to view their store's Orders and log Cases. A proposal gives each a full Sales Cloud licence so \"they can do anything later\".",
    prompt: "What should the architect recommend?",
    choices: [
      { label: "Full Sales Cloud licences for all 5,000, since their future needs are hard to predict", correct: false, explanation: "Buying the most expensive licence for a narrow need is costly and widens the security surface." },
      { label: "One shared login per store to save licences", correct: false, explanation: "Shared logins break audit trails and the licence terms." },
      { label: "A licence that fits their tasks, such as Experience Cloud", correct: true, explanation: "Match licences to what users really do. Community licences suit external franchise users viewing their own data." },
      { label: "No licences: email them a weekly Order report", correct: false, explanation: "They need to log Cases and see current data, not weekly snapshots." },
    ],
    takeaway: "Licensing is part of the architecture: fit licence types to real tasks and user populations.",
  },
  {
    id: "exam-arc-s016",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture", "DevOps"],
    title: "Reversible and irreversible decisions",
    scenario:
      "Two decisions are on the table this week: the label of a new tab, and the external ID strategy for 30 million customer records that four systems will reference.",
    prompt: "How should the architect spend design time?",
    choices: [
      { label: "Decide the label fast; spend the time on the ID strategy", correct: true, explanation: "Cheap-to-reverse decisions should be fast; the ID strategy is hard to change once four systems depend on it." },
      { label: "Give both decisions the same review process for consistency", correct: false, explanation: "Equal process for unequal risk wastes time on trivial choices." },
      { label: "Defer both until the end of the project", correct: false, explanation: "The ID strategy is needed early because integrations and migration depend on it." },
      { label: "Let the developers decide both on their own, since both are really just technical details", correct: false, explanation: "The ID strategy is an architectural decision that affects other systems." },
    ],
    takeaway: "Spend design effort in proportion to how hard a decision is to undo.",
  },
  {
    id: "exam-arc-s017",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture", "Integration"],
    title: "Middleware or point-to-point",
    scenario:
      "Salesforce must exchange data with the ERP today. In the next two years, a warehouse system, a loyalty platform and a data lake will also need the same Order events.",
    prompt: "Which approach scales best?",
    choices: [
      { label: "Direct Apex callouts from Salesforce to each new system as it arrives, one integration per system", correct: false, explanation: "Point-to-point grows into a web of connections that Salesforce must maintain and retry." },
      { label: "Publish Order events once to a bus each system subscribes to", correct: true, explanation: "Publish once, consume many: new systems subscribe without changing Salesforce." },
      { label: "Let each system query Salesforce's REST API every five minutes", correct: false, explanation: "Polling by many systems burns API limits and adds delay." },
      { label: "Export Orders to a shared FTP folder nightly", correct: false, explanation: "Batch files are slow and fragile for event-driven needs." },
    ],
    takeaway: "When several consumers need the same data, decouple producers from consumers with events or middleware.",
  },
  {
    id: "exam-arc-s018",
    difficulty: "Expert",
    level: "architect-thinking",
    topics: ["Architecture"],
    title: "Presenting trade-offs",
    scenario:
      "The CFO must choose between two integration designs. Option A costs less and launches sooner but loses some orders' tax detail during ERP outages. Option B costs more and takes six more weeks.",
    prompt: "How should the architect present this?",
    choices: [
      { label: "Present only Option B, since it is technically better", correct: false, explanation: "Hiding an option removes the business owner's decision." },
      { label: "Show the full technical diagrams for both designs and let the CFO work out the trade-offs alone", correct: false, explanation: "The architect's job is to translate technical detail into business consequences." },
      { label: "Pick Option A because launching sooner always wins", correct: false, explanation: "That decides a business-risk question on the CFO's behalf." },
      { label: "Explain cost, timing and business risk, and recommend one", correct: true, explanation: "Decision makers need consequences in business terms and the architect's recommendation, then they choose." },
    ],
    takeaway: "Present options as business consequences, give a clear recommendation, and let the owner decide.",
  },
];
