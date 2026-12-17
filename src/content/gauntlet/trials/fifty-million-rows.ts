import type { GauntletTrial } from "../types";

/** Illustrative GlobalMart scenario. Thresholds checked against Salesforce's large data volume guide (Dec 2026). */
const trial: GauntletTrial = {
  slug: "fifty-million-rows",
  start: "fmr-1",
  sources: [
    { label: "Best practices for large data volumes: indexes", url: "https://developer.salesforce.com/docs/platform/salesforce-large-data-volumes-bp/guide/ldv-deployments-infrastructure-indexes.html" },
    { label: "Bulk API 2.0: organise data to minimise lock contention", url: "https://developer.salesforce.com/docs/platform/api-asynch/guide/datafiles-organize-data.html" },
  ],
  stages: [
    {
      id: "fmr-1",
      title: "Monday · The query that worked in UAT",
      minutes: 8,
      briefing: `\`Shipment__c\` now holds **52 million** rows and grows by 1.5 million a month. UAT had 80,000. Facts about its fields:

\`Warehouse__c\` is a lookup (400 warehouses; the national hub alone has 9.2 million shipments, a typical warehouse about 130,000). \`Region__c\` is a text field with a custom index (6 regions; APAC has 9 million rows). \`External_Id__c\` is a unique External ID. \`Status__c\` is a picklist with no custom index. \`CreatedDate\` for the last 7 days covers about 700,000 rows.

Standard indexes are used below 30% of the first million rows and 15% of the rest; custom indexes below 10% and 5%, with lower hard caps on top of that.`,
      evidence: {
        lang: "log",
        source: `System.QueryException: Non-selective query against large object type (more than 200000 rows).
Consider an indexed filter or contact salesforce.com about custom indexing.
  Trigger.ShipmentTrigger: line 12, column 1
// line 12: [SELECT Id FROM Shipment__c WHERE Status__c = 'Exception']`,
      },
      items: [
        {
          id: "fmr-1-selective",
          kind: "multi",
          points: 15,
          prompt: "Select every filter that the query optimizer can run selectively through an index on this table.",
          options: [
            {
              label: "WHERE Warehouse__c = :typicalWarehouseId",
              correct: true,
              explanation: "Lookups get a standard index, and 130,000 rows is well under the threshold.",
            },
            {
              label: "WHERE CreatedDate = LAST_N_DAYS:7",
              correct: true,
              explanation: "CreatedDate has a standard index, and 700,000 rows is under the standard threshold and cap.",
            },
            {
              label: "WHERE External_Id__c = :extId",
              correct: true,
              explanation: "External IDs are indexed and this one is unique: at most one row.",
            },
            {
              label: "WHERE Warehouse__c = :nationalHubId",
              explanation: "9.2 million rows is far past what any index threshold allows, so the optimizer scans the table.",
            },
            {
              label: "WHERE Region__c = 'APAC'",
              explanation: "9 million rows is far over the custom index threshold.",
            },
            {
              label: "WHERE Status__c != 'Delivered'",
              explanation: "Status__c has no index, and negative operators like != usually can't use an index anyway.",
            },
            {
              label: "WHERE Region__c = null",
              explanation: "Index tables leave out nulls by default, so this can't use the Region__c index unless Support rebuilds it to include them.",
            },
          ],
        },
        {
          id: "fmr-1-trigger",
          kind: "single",
          points: 10,
          prompt: "The same query in line 12 runs fine from Anonymous Apex in a smaller sandbox. Why does it throw in the production trigger?",
          options: [
            {
              label: "In triggers, a non-selective query on an object with over 200,000 rows throws instead of scanning.",
              correct: true,
              explanation: "That's exactly the exception in the log. Outside triggers the same query is merely slow; inside one it fails.",
            },
            {
              label: "Triggers run in system mode, which disables indexes so that sharing can't be bypassed.",
              explanation: "System mode affects sharing and permissions, not whether the optimizer uses indexes.",
            },
            {
              label: "Picklist fields can't be filtered in trigger context; the query must use the field's API value instead.",
              explanation: "Filtering on a picklist is allowed anywhere. The problem is selectivity on a large object.",
            },
            {
              label: "The trigger's 100-query limit is reached by this line because each filter counts as a separate query.",
              explanation: "A filter isn't a separate query; the exception is about selectivity, not the query count.",
            },
          ],
        },
        {
          id: "fmr-1-skinny",
          kind: "single",
          points: 10,
          prompt: "A colleague suggests a skinny table for the shipment list views. Which statement about skinny tables is true?",
          options: [
            {
              label: "Support creates them; up to 100 columns from one object, kept in sync automatically, no other objects' fields.",
              correct: true,
              explanation: "You request skinny tables from Support. They can't contain fields from other objects, are limited to 100 columns, and Salesforce keeps them in sync with the source table.",
            },
            {
              label: "An admin creates them in Setup, and they can join Account and Warehouse fields into the shipment table to avoid lookups.",
              explanation: "You can't create skinny tables yourself, and they can't include fields from other objects.",
            },
            {
              label: "They are refreshed nightly, so list views built on them show yesterday's data.",
              explanation: "Skinny tables are kept in sync with their source table, not refreshed on a schedule.",
            },
            {
              label: "They replace the need for indexes, because the optimizer always scans a skinny table instead of the base table.",
              explanation: "Skinny tables reduce joins and row width; selective filters and indexes still matter.",
            },
          ],
        },
      ],
      next: "fmr-2",
      lesson: "Selectivity is arithmetic on your real data, not a property of a field. Know the thresholds and test with production-sized volumes.",
    },
    {
      id: "fmr-2",
      title: "Tuesday · The nightly batch",
      minutes: 8,
      briefing: `A nightly Batch Apex job recalculates delivery SLAs. Its start() returns \`Database.getQueryLocator('SELECT Id, Warehouse__c, ... FROM Shipment__c')\` with no filter, and every execute() updates the shipments it gets. \`Shipment__c\` is the detail side of a master-detail to \`Warehouse__c\`, which has roll-up summary fields.

Last night it failed at once. The night before, it ran for six hours with hundreds of \`UNABLE_TO_LOCK_ROW\` errors.`,
      items: [
        {
          id: "fmr-2-locator",
          kind: "single",
          points: 10,
          prompt: "Why did last night's run fail immediately?",
          options: [
            {
              label: "A QueryLocator can return at most 50 million records; past that the batch is terminated and marked Failed.",
              correct: true,
              explanation: "The table crossed 50 million rows. Batch Apex stops a job whose QueryLocator returns more than 50 million records.",
            },
            {
              label: "start() hit the 50,000-row SOQL limit, because a QueryLocator counts toward the normal per-transaction query-row limit.",
              explanation: "A QueryLocator bypasses the 50,000-row limit; that's why it exists. The ceiling is 50 million.",
            },
            {
              label: "The default scope of 200 is too large for 52 million rows and must be raised to 2,000.",
              explanation: "Scope size doesn't change how many records the locator may return.",
            },
            {
              label: "Five batch jobs were already running, so the sixth was rejected at once by the flex queue.",
              explanation: "Extra jobs wait in the flex queue (up to 100); they aren't failed.",
            },
          ],
        },
        {
          id: "fmr-2-locks",
          kind: "multi",
          points: 15,
          prompt: "Select every change that reduces the UNABLE_TO_LOCK_ROW errors.",
          options: [
            {
              label: "Order the start query by Warehouse__c, so one warehouse's shipments land in the same chunk instead of several parallel ones.",
              correct: true,
              explanation: "Updating a detail record locks its master (and roll-ups recalculate on it). Grouping children by parent stops parallel chunks fighting over the same warehouse.",
            },
            {
              label: "Reduce the scope size, so each transaction holds its parent locks for less time.",
              correct: true,
              explanation: "Smaller transactions finish sooner, so locks are released sooner and other chunks wait less.",
            },
            {
              label: "Run five copies of the batch at once, one per region, so each copy touches fewer rows.",
              explanation: "More parallel writers on the same warehouses means more contention, not less.",
            },
            {
              label: "Implement Database.Stateful so chunks share their locks with each other.",
              explanation: "Stateful keeps instance variables between chunks. It has nothing to do with database locks.",
            },
            {
              label: "Declare the class without sharing, so sharing calculations don't lock the rows.",
              explanation: "Sharing keywords decide which records are visible. They don't change row or parent locking.",
            },
          ],
        },
        {
          id: "fmr-2-decision",
          kind: "single",
          points: 15,
          prompt: "The table will reach 80 million rows within two years. What is your data strategy?",
          options: [
            {
              label: "Archive delivered shipments older than 18 months to an external store or Big Object, keep a key, then hard delete them.",
              score: 15,
              next: "fmr-3a",
              consequence:
                "The business signs off on an 18-month window. 31 million rows are eligible for archive, and the first archive run is scheduled for Saturday.",
              explanation: "Keeping the operational table small is the only fix that keeps working as volume grows. Archive with a key so history stays reachable.",
            },
            {
              label: "Keep everything and request a new skinny table and custom index from Support for every slow report.",
              score: 4,
              next: "fmr-3b",
              consequence:
                "Support adds two indexes. The next week a new regional report times out, and the nightly batch is still over the 50 million limit.",
              explanation: "Indexes and skinny tables buy time on specific queries but don't stop the table growing past batch and reporting limits.",
            },
            {
              label: "Move Shipment__c into a Big Object now and point every trigger, flow and report at it.",
              score: 0,
              next: "fmr-3b",
              consequence:
                "The build stalls on day one: none of the triggers, flows or standard reports can run on the Big Object. Operations needs a working shipment table by Friday.",
              explanation: "Big Objects don't support triggers, flows or standard reports, so they can't hold live operational data.",
            },
            {
              label: "Delete old shipments with a normal delete so they sit in the Recycle Bin and stop counting toward query performance and storage.",
              score: 0,
              next: "fmr-3b",
              consequence:
                "Queries get slower, not faster, and storage alarms fire. Half the deleted rows are purged before anyone exported them.",
              explanation: "Soft-deleted rows stay in the table until purged and still affect performance, and the Recycle Bin is no archive.",
            },
          ],
        },
      ],
      lesson: "Batch Apex has a ceiling and parent locks have a cost. At this size, keeping the table small beats tuning around it.",
    },
    {
      id: "fmr-3a",
      title: "Saturday · Archive day",
      minutes: 7,
      briefing: `Archived shipments go into a Big Object, \`Shipment_Archive__b\`, whose index is (\`Warehouse__c\`, \`Shipped_Date__c\`, \`Shipment_Number__c\`) in that order. Support agents must still be able to look up old shipments. After the copy is verified, the originals are hard deleted through Bulk API 2.0.`,
      items: [
        {
          id: "fmr-3a-bigquery",
          kind: "single",
          points: 10,
          prompt: "Which SOQL query on Shipment_Archive__b is valid?",
          options: [
            {
              label: "WHERE Warehouse__c = :w AND Shipped_Date__c > :since",
              correct: true,
              explanation: "Big Object queries must filter index fields in order without gaps, and a range is allowed on the last field in the query.",
            },
            {
              label: "WHERE Shipped_Date__c > :since",
              explanation: "It skips the first index field, Warehouse__c.",
            },
            {
              label: "WHERE Warehouse__c = :w AND Shipment_Number__c = :num",
              explanation: "It leaves a gap: Shipped_Date__c sits between the two fields in the index.",
            },
            {
              label: "WHERE Warehouse__c = :w AND Customer_Email__c = :email",
              explanation: "Only index fields can be filtered in a Big Object SOQL query.",
            },
          ],
        },
        {
          id: "fmr-3a-harddelete",
          kind: "multi",
          points: 15,
          prompt: "About the hard delete step, select every statement that is true.",
          options: [
            {
              label: "The user running it needs the Bulk API Hard Delete permission.",
              correct: true,
              explanation: "Hard delete is gated behind its own permission because it can't be undone.",
            },
            {
              label: "Hard-deleted records skip the Recycle Bin and can't be undeleted.",
              correct: true,
              explanation: "That's the point of hard delete, and why the verified archive must exist first.",
            },
            {
              label: "Bulk API 2.0 offers it as the hardDelete job operation.",
              correct: true,
              explanation: "Bulk API 2.0 ingest jobs support insert, update, upsert, delete and hardDelete.",
            },
            {
              label: "Hard-deleted records can be restored from the Recycle Bin for 15 days.",
              explanation: "They never enter the Recycle Bin.",
            },
            {
              label: "Files and attachments on the shipments are moved into the Big Object automatically.",
              explanation: "Nothing is archived automatically; files must be handled by your own process.",
            },
          ],
        },
      ],
      next: "fmr-4",
      lesson: "Archive in the shape you will query: a Big Object index is a contract on how you can search, and a hard delete is forever.",
    },
    {
      id: "fmr-3b",
      title: "Saturday · The report that times out",
      minutes: 7,
      briefing: `No archive happened. The operations dashboard now times out every morning, the nightly batch still fails, and someone has proposed moving more data into Big Objects. You have one meeting to set the record straight.`,
      items: [
        {
          id: "fmr-3b-report",
          kind: "single",
          points: 10,
          prompt: "What is the most effective change you can make to the timing-out shipment report today?",
          options: [
            {
              label: "Add a selective filter on an indexed field, such as a narrow CreatedDate range, so its query can use an index.",
              correct: true,
              explanation: "Reports run queries too. A selective indexed filter lets the optimizer avoid a full scan of 52 million rows.",
            },
            {
              label: "Switch the report format from tabular to matrix so Salesforce aggregates it on the server.",
              explanation: "Format changes don't change how many rows the underlying query has to read.",
            },
            {
              label: "Add more columns to the report so it fetches everything in one pass.",
              explanation: "Wider rows make it slower, not faster.",
            },
            {
              label: "Schedule the report to run overnight, when the org is quiet, so the query gets more processing time and won't time out.",
              explanation: "Scheduled reports hit the same query limits and timeouts.",
            },
          ],
        },
        {
          id: "fmr-3b-bigobjects",
          kind: "multi",
          points: 15,
          prompt: "About Big Objects, select every statement that is true.",
          options: [
            {
              label: "They don't support triggers, flows or processes.",
              correct: true,
              explanation: "That's why live operational data can't move there.",
            },
            {
              label: "SOQL on them must filter index fields in their defined order.",
              correct: true,
              explanation: "Queries must follow the index, without gaps.",
            },
            {
              label: "They can be populated through the APIs or with Database.insertImmediate in Apex.",
              correct: true,
              explanation: "Big Objects are written through the APIs or insertImmediate, not normal DML.",
            },
            {
              label: "They work in standard reports and dashboards like any custom object.",
              explanation: "Standard reports and dashboards don't support Big Objects.",
            },
            {
              label: "They support sharing rules to control record access.",
              explanation: "Big Objects don't support sharing rules; access is controlled by object and field permissions.",
            },
          ],
        },
      ],
      next: "fmr-4",
      lesson: "Tuning buys weeks, archiving buys years. Big Objects are an archive, not a faster custom object.",
    },
    {
      id: "fmr-4",
      title: "Friday · Skew",
      minutes: 6,
      briefing: `Two last findings. The integration user owns **14 million** shipments, and its role sits in the middle of the hierarchy under a regional manager. Separately, every unmatched web order is attached to one placeholder account, "Unassigned Customer", which now has **600,000** child records, and inserts against it fail at peak.`,
      items: [
        {
          id: "fmr-4-ownership",
          kind: "single",
          points: 10,
          prompt: "What is the right fix for the integration user's ownership skew?",
          options: [
            {
              label: "Give that user no role, or a top-level role, so hierarchy changes don't trigger sharing recalculation on its records.",
              correct: true,
              explanation: "Salesforce's guidance for unavoidable ownership skew is to keep the owner out of the hierarchy or at its top, so hierarchy changes don't ripple through its records.",
            },
            {
              label: "Move the user under every regional manager's role, so each region sees its own shipments without sharing rules.",
              explanation: "A user has one role, and putting a huge owner deep in the hierarchy is exactly what makes recalculation expensive.",
            },
            {
              label: "Change the org-wide default for shipments to Public Read/Write so ownership stops mattering.",
              explanation: "That hides the problem by throwing away access control.",
            },
            {
              label: "Split ownership randomly across 10 integration users that share the same mid-hierarchy role, so no single owner has millions.",
              explanation: "Spreading it can help, but random owners under a mid-hierarchy role keep the recalculation cost and confuse ownership.",
            },
          ],
        },
        {
          id: "fmr-4-accountskew",
          kind: "single",
          points: 10,
          prompt: "Why do inserts against the placeholder account fail at peak?",
          options: [
            {
              label: "Each child insert locks the parent account, so parallel inserts queue on one record: classic account data skew.",
              correct: true,
              explanation: "Concurrent child inserts all wait for the same parent lock and time out. Spread unmatched orders across several placeholder accounts, or don't attach them until matched.",
            },
            {
              label: "An account can have at most 500,000 child records of one type, so every insert past that limit is rejected outright.",
              explanation: "There's no such hard limit. The failures are lock timeouts.",
            },
            {
              label: "Its sharing table is full, so new children have no sharing rows to inherit.",
              explanation: "Sharing tables don't fill up. Skew makes sharing recalculation slow, but the insert failures are locks.",
            },
            {
              label: "The placeholder account has too many fields, so each child insert reads too much data.",
              explanation: "Field count isn't the issue. Parent locking is.",
            },
          ],
        },
      ],
      lesson: "Skew is a design smell: one owner or one parent for millions of rows turns every sharing change and every insert into a queue.",
    },
  ],
};

export default trial;
