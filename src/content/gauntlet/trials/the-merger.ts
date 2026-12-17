import type { GauntletTrial } from "../types";

/** Illustrative GlobalMart scenario. CDC and identity facts checked against Salesforce docs and the Spring '26 release (Dec 2026). */
const trial: GauntletTrial = {
  slug: "the-merger",
  start: "mrg-1",
  sources: [
    { label: "Change Data Capture: overflow events", url: "https://developer.salesforce.com/docs/atlas.en-us.change_data_capture.meta/change_data_capture/cdc_other_events_overflow.htm" },
    { label: "Change Data Capture: gap events", url: "https://developer.salesforce.com/docs/atlas.en-us.change_data_capture.meta/change_data_capture/cdc_other_events_gap.htm" },
    { label: "Spring '26 architect highlights (External Client Apps)", url: "https://www.salesforce.com/blog/spring-26-release-architect-highlights/" },
  ],
  stages: [
    {
      id: "mrg-1",
      title: "Day 1 · Two orgs",
      minutes: 8,
      briefing: `GlobalMart has bought NorthPeak Outdoor. Both companies run Salesforce in separate orgs, and both sell to many of the same B2B customers. The board has ruled out a big-bang org merge for at least 18 months.

From day one, GlobalMart's account managers want to see NorthPeak's accounts and open opportunities next to their own, without retyping anything. Staff will work in both orgs.`,
      items: [
        {
          id: "mrg-1-view",
          kind: "single",
          points: 10,
          prompt: "What gives sales a read-only view of NorthPeak's accounts in the GlobalMart org fastest, without copying data?",
          options: [
            {
              label: "Salesforce Connect with the cross-org adapter, exposing NorthPeak accounts and opportunities as external objects.",
              correct: true,
              explanation: "External objects read the data live from the other org at view time. Nothing is copied, so there's no sync to build on day one.",
            },
            {
              label: "A nightly Data Loader export of NorthPeak accounts, imported into GlobalMart as new Account records.",
              explanation: "That copies data, creates duplicates of shared customers, and is stale by morning.",
            },
            {
              label: "Merge the orgs during the first weekend with a full metadata and data migration.",
              explanation: "The board ruled out a big-bang merge, and it's the slowest, riskiest path.",
            },
            {
              label: "Give every GlobalMart rep a NorthPeak licence and tell them to check both orgs.",
              explanation: "It's expensive and doesn't give one view; reps still flip between orgs.",
            },
          ],
        },
        {
          id: "mrg-1-external",
          kind: "multi",
          points: 15,
          prompt: "About external objects through the cross-org adapter, select every statement that is true.",
          options: [
            {
              label: "The records stay in NorthPeak's org; viewing them makes a call to that org at access time.",
              correct: true,
              explanation: "External objects are views onto data that stays at the source.",
            },
            {
              label: "Those calls use NorthPeak's REST API and count against the provider org's API request limits.",
              correct: true,
              explanation: "The cross-org adapter calls the provider org's REST API, so heavy use eats NorthPeak's daily API budget.",
            },
            {
              label: "Writes are possible only when the external object is set as writable and the source allows them.",
              correct: true,
              explanation: "External objects are read-only unless you enable writable external objects and the adapter and source support it.",
            },
            {
              label: "External object records count against GlobalMart's data storage.",
              explanation: "The data isn't stored in the subscriber org, so it doesn't use its data storage.",
            },
            {
              label: "Roll-up summary fields on GlobalMart accounts can total NorthPeak's external opportunities.",
              explanation: "Roll-up summaries work on master-detail relationships between standard and custom objects, not external objects.",
            },
          ],
        },
        {
          id: "mrg-1-sso",
          kind: "single",
          points: 10,
          prompt: "Staff must sign in to both orgs with one corporate login. What do you set up?",
          options: [
            {
              label: "SAML SSO from the corporate identity provider into both orgs' My Domains, matching users by Federation ID.",
              correct: true,
              explanation: "One IdP, two service providers: each org trusts the corporate IdP and maps the assertion to a user by Federation ID.",
            },
            {
              label: "Set every user's password to be the same in both orgs and require it to rotate together.",
              explanation: "That's two credentials kept in step by hand, not single sign-on, and it doubles the attack surface.",
            },
            {
              label: "Use the cross-org adapter's connection to log users in to the other org automatically.",
              explanation: "Salesforce Connect reads data; it doesn't sign people in to the other org.",
            },
            {
              label: "Share one integration user's login among staff who need the other org.",
              explanation: "Shared logins break auditing and licensing, and are a security failure.",
            },
          ],
        },
      ],
      next: "mrg-2",
      lesson: "Day one is about visibility, not migration: virtualise data you only need to see, and centralise identity before you move anything.",
    },
    {
      id: "mrg-2",
      title: "Month 2 · The customer master",
      minutes: 8,
      briefing: `Reading is no longer enough: both orgs now update shared customers, and finance needs one golden customer record for credit limits. A middleware platform is available. Both orgs publish Change Data Capture events for Account.

In the first test, the same account's Phone changed back and forth between the two orgs every few seconds until someone switched the sync off.`,
      items: [
        {
          id: "mrg-2-golden",
          kind: "order",
          points: 15,
          prompt: "Put the steps to establish a golden customer record in order.",
          options: [
            {
              label: "Agree match rules and field-by-field survivorship (which source wins for each field).",
              explanation: "Everything else depends on knowing when two records are the same customer and which value wins.",
            },
            {
              label: "Issue a global customer key from the master and add it as an External ID field in both orgs.",
              explanation: "The key gives every system one identifier to upsert on.",
            },
            {
              label: "Backfill the key into existing records with bulk upserts on the External ID.",
              explanation: "Existing data has to carry the key before live syncs depend on it.",
            },
            {
              label: "Switch the live integrations to upsert by the global key.",
              explanation: "Only once every record has a key can syncs safely upsert on it.",
            },
            {
              label: "Monitor a duplicate and conflict queue and tune the rules.",
              explanation: "Matching is never perfect on day one; a queue for conflicts keeps the master trustworthy.",
            },
          ],
        },
        {
          id: "mrg-2-loop",
          kind: "single",
          points: 10,
          prompt: "What stops the ping-pong between the orgs?",
          options: [
            {
              label: "Skip change events caused by the integration itself, using the event header's commitUser or changeOrigin.",
              correct: true,
              explanation: "Each change event's header says who committed it and, when the client sets it, where it came from. Ignoring the integration's own writes breaks the loop.",
            },
            {
              label: "Turn on CDC enrichment so every event includes the Phone field.",
              explanation: "Enrichment adds fields to events; it doesn't stop an echo.",
            },
            {
              label: "Buy a higher CDC event delivery allocation so events are delivered faster than the loop can turn them around.",
              explanation: "Faster delivery makes the loop spin faster.",
            },
            {
              label: "Add a validation rule in both orgs that blocks Phone changes.",
              explanation: "That blocks real users' updates too.",
            },
          ],
        },
        {
          id: "mrg-2-decision",
          kind: "single",
          points: 15,
          prompt: "For the next 18 months, which system is the source of truth for customers, and how do the orgs stay in step?",
          options: [
            {
              label: "A master data hub owns the golden record; both orgs publish CDC to the middleware and receive upserts by global key, with field-level survivorship.",
              score: 15,
              next: "mrg-3a",
              consequence:
                "The hub goes live in week 7. Conflicts drop to a few dozen a day, all in one queue. Then NorthPeak announces a data cleanup.",
              explanation: "A hub with survivorship gives one answer per field and keeps both orgs as consumers, which is what an 18-month coexistence needs.",
            },
            {
              label: "Point-to-point sync in both directions between the orgs, with the last update winning on every field.",
              score: 3,
              next: "mrg-3b",
              consequence:
                "It works in testing. In production, near-simultaneous edits in both orgs overwrite each other, and finance finds credit limits flipping overnight.",
              explanation: "Last-writer-wins across two masters has no notion of which source is trusted for which field, and races at scale.",
            },
            {
              label: "Each org keeps its own copy, and a monthly spreadsheet reconciliation finds the differences.",
              score: 0,
              next: "mrg-3b",
              consequence: "By the first reconciliation the spreadsheet has 41,000 differences and finance has approved credit twice for the same customer.",
              explanation: "Monthly manual reconciliation can't support shared credit limits.",
            },
            {
              label: "Merge NorthPeak's data into the GlobalMart org this month and retire NorthPeak's org early.",
              score: 0,
              next: "mrg-3b",
              consequence: "The rushed migration is rolled back after NorthPeak's order processing breaks. You're back to two orgs, minus a month.",
              explanation: "The board ruled out a big-bang merge for good reasons. A forced migration without design breaks running operations.",
            },
          ],
        },
      ],
      lesson: "Two systems that both write need one referee. Decide survivorship per field before you sync anything.",
    },
    {
      id: "mrg-3a",
      title: "Month 5 · The CDC storm",
      minutes: 7,
      briefing: `NorthPeak ran a data cleanup on a Friday night: one Apex transaction updated 6 fields on each of 40,000 accounts. On Monday the middleware team admits their subscriber was down from Thursday evening to Monday morning.`,
      items: [
        {
          id: "mrg-3a-overflow",
          kind: "single",
          points: 10,
          prompt: "Among the cleanup's events the subscriber finds one with changeType GAP_OVERFLOW. What must it do?",
          options: [
            {
              label: "Resync Account from the source for that window: an overflow event has headers only, no record IDs or values.",
              correct: true,
              explanation: "A transaction with more than 100,000 changes (each changed field counts) sends change events for the first 100,000, then an overflow event with headers only. The rest must be read from the source.",
            },
            {
              label: "Replay the channel from the overflow event's replay ID, which redelivers each of the missing changes one by one.",
              explanation: "There are no missing events to replay; they were never generated.",
            },
            {
              label: "Nothing: Salesforce redelivers overflowed changes as normal events once the load drops.",
              explanation: "Overflowed changes are never sent as change events.",
            },
            {
              label: "Ask Salesforce to raise the 100,000-change limit and rerun the cleanup.",
              explanation: "The fix belongs in the subscriber: resync when told to.",
            },
          ],
        },
        {
          id: "mrg-3a-replay",
          kind: "multi",
          points: 15,
          prompt: "About recovering the outage, select every statement that is true.",
          options: [
            {
              label: "Change events are kept for 3 days, so changes from Thursday evening can no longer be replayed on Monday morning.",
              correct: true,
              explanation: "CDC events are retained for 72 hours. Anything older needs a resync from the source.",
            },
            {
              label: "Subscribing with replay ID -2 delivers every event still retained.",
              correct: true,
              explanation: "-2 means all retained events from the earliest; -1 means only new events.",
            },
            {
              label: "A gap event carries the record IDs that changed but not the changed field values.",
              correct: true,
              explanation: "Gap events tell you which records to re-read; they don't contain the field data.",
            },
            {
              label: "Subscribing with replay ID -1 starts from the earliest retained event.",
              explanation: "-1 means new events only, from the time you subscribe.",
            },
            {
              label: "Change events for all objects are delivered in one global order, so cross-object ordering is guaranteed.",
              explanation: "Order is kept per channel and per record through the transaction, not globally across all objects.",
            },
          ],
        },
      ],
      next: "mrg-4",
      lesson: "Event streams are a fast path, not the system of record. Every subscriber needs a resync path for gaps, overflows and outages longer than the retention window.",
    },
    {
      id: "mrg-3b",
      title: "Month 5 · Credit limits are flipping",
      minutes: 7,
      briefing: `Finance has frozen credit approvals: a customer's credit limit changed four times in one night as the orgs overwrote each other. The CFO wants the cause and a fix by the end of the week.`,
      items: [
        {
          id: "mrg-3b-cause",
          kind: "single",
          points: 10,
          prompt: "What is the underlying cause?",
          options: [
            {
              label: "Two systems both write the same fields with no survivorship rule, so whichever update lands last wins, even when it's stale.",
              correct: true,
              explanation: "Without a referee per field, near-simultaneous edits race and stale values overwrite fresh ones.",
            },
            {
              label: "CDC events arrive out of order across orgs because Salesforce batches them nightly.",
              explanation: "CDC is near real time. The race comes from having two masters, not from delivery batching.",
            },
            {
              label: "Credit limit is a currency field, and currency fields can't be synced between orgs.",
              explanation: "Currency fields sync fine. The problem is ownership of the value.",
            },
            {
              label: "The middleware's API user lacks Modify All Data, so some updates fail silently.",
              explanation: "Failed updates would leave values unchanged, not flip them.",
            },
          ],
        },
        {
          id: "mrg-3b-fix",
          kind: "multi",
          points: 15,
          prompt: "Select everything that belongs in the fix.",
          options: [
            {
              label: "Make one system the owner of credit limit, and make it read-only everywhere else.",
              correct: true,
              explanation: "A field with one writer can't race.",
            },
            {
              label: "Ignore change events produced by the integration user so its own writes don't echo back.",
              correct: true,
              explanation: "Echo suppression via commitUser or changeOrigin stops loops.",
            },
            {
              label: "Key every sync on a shared global customer ID stored as an External ID in both orgs.",
              correct: true,
              explanation: "Upserting on a shared key prevents duplicates and mismatched records.",
            },
            {
              label: "Sync more often, every 10 seconds, so values are never stale for long.",
              explanation: "Faster syncing makes the race more frequent.",
            },
            {
              label: "Let each region's users choose which org's value is right when they open the record.",
              explanation: "That spreads the conflict to every user instead of resolving it.",
            },
          ],
        },
      ],
      next: "mrg-4",
      lesson: "Last-writer-wins is not a strategy. Give every field one owner.",
    },
    {
      id: "mrg-4",
      title: "Month 6 · The API budget",
      minutes: 6,
      briefing: `The middleware upserts about 2 million records a day into each org one record per REST call, and NorthPeak's org hit its daily API limit twice this month. Separately, a vendor for a new integration has asked for "a username, password and security token".`,
      items: [
        {
          id: "mrg-4-api",
          kind: "single",
          points: 10,
          prompt: "Which change cuts API consumption the most without losing near-real-time sync?",
          options: [
            {
              label: "Bulk API 2.0 for backfills and large jobs, and sObject Collections (up to 200 records a call) for the near-real-time upserts.",
              correct: true,
              explanation: "Moving from one record per call to up to 200 per call cuts calls by up to 200 times, and bulk jobs suit big loads.",
            },
            {
              label: "Wrap each record in its own Composite request, because composite calls don't count against the API limit.",
              explanation: "A composite request counts as one call, but one record per composite call saves nothing.",
            },
            {
              label: "Poll both orgs every minute with SOQL instead of using CDC, so updates batch naturally.",
              explanation: "Polling adds calls, and CDC delivery doesn't use REST API calls.",
            },
            {
              label: "Switch the middleware to the SOAP API, which has its own separate daily limit.",
              explanation: "SOAP and REST calls share the same daily API request limit.",
            },
          ],
        },
        {
          id: "mrg-4-auth",
          kind: "single",
          points: 10,
          prompt: "How do you answer the vendor?",
          options: [
            {
              label: "No passwords: create an External Client App with the JWT bearer or client credentials flow, a least-privilege integration user, narrow scopes and IP restrictions.",
              correct: true,
              explanation: "New connected app creation is restricted from Spring '26, and External Client Apps support only modern OAuth flows, not the username-password flow.",
            },
            {
              label: "Create a new connected app with the username-password flow, since it's the simplest for server-to-server work.",
              explanation: "New connected apps are restricted by default from Spring '26, and the username-password flow is a legacy pattern External Client Apps don't support.",
            },
            {
              label: "Give the vendor a system administrator's login so the integration never fails on permissions.",
              explanation: "Shared admin credentials are a breach waiting to happen.",
            },
            {
              label: "Send them a session ID in an outbound message each night.",
              explanation: "Session IDs in outbound messages are deprecated, and a session ID is a bearer credential in transit.",
            },
          ],
        },
      ],
      lesson: "Budget API calls like money and treat credentials like keys to the building: batched calls, modern OAuth, least privilege.",
    },
  ],
};

export default trial;
