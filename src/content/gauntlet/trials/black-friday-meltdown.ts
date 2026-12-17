import type { GauntletTrial } from "../types";

/** Illustrative GlobalMart incident. Limits checked against the Apex Developer Guide and Platform Events Developer Guide (Dec 2026). */
const trial: GauntletTrial = {
  slug: "black-friday-meltdown",
  start: "bfm-1",
  sources: [
    { label: "Apex governor limits", url: "https://developer.salesforce.com/docs/atlas.en-us.salesforce_app_limits_cheatsheet.meta/salesforce_app_limits_cheatsheet/salesforce_app_limits_platform_apexgov.htm" },
    { label: "Retry event triggers with EventBus.RetryableException", url: "https://developer.salesforce.com/docs/atlas.en-us.platform_events.meta/platform_events/platform_events_subscribe_apex_refire.htm" },
  ],
  stages: [
    {
      id: "bfm-1",
      title: "02:07 · The first page",
      minutes: 8,
      briefing: `Storefront orders arrive through the REST API in batches of up to 200 and are inserted into \`Order__c\`. An after-insert trigger enqueues one \`OrderSyncJob\` per trigger batch. The job asks SAP for a credit check on each order and then hands approved orders to the payment gateway.

At 02:04 the async queue started throwing. Order volume is 14 times a normal Friday. The evidence below is the job class and the first errors from the log.`,
      evidence: {
        lang: "apex + log",
        source: `public class OrderSyncJob implements Queueable, Database.AllowsCallouts {
  private List<Order__c> orders;                    // up to 200, from the trigger batch
  public OrderSyncJob(List<Order__c> orders) { this.orders = orders; }

  public void execute(QueueableContext ctx) {
    for (Order__c o : orders) {
      HttpRequest req = SapClient.creditCheckRequest(o);
      req.setTimeout(120000);
      HttpResponse r = new Http().send(req);
      o.Credit_Status__c = r.getStatusCode() == 200 ? 'Approved' : 'Review';
      update o;
      if (r.getStatusCode() == 200) {
        System.enqueueJob(new PaymentCaptureJob(o.Id));   // line 41
      }
    }
  }
}

02:04:11 System.LimitException: Too many queueable jobs added to the queue: 2
         Class.OrderSyncJob.execute: line 41
02:05:40 System.CalloutException: Read timed out`,
      },
      items: [
        {
          id: "bfm-1-defects",
          kind: "multi",
          points: 15,
          prompt: "Select every defect that will make this job fail in production with a full 200-order batch.",
          options: [
            {
              label: "It enqueues more than one job from inside a Queueable's execute(), which allows only one child job.",
              correct: true,
              explanation: "An executing Queueable may add only one job with System.enqueueJob. The second approved order throws the LimitException in the log.",
            },
            {
              label: "It makes one callout per order, and 200 callouts exceed the per-transaction callout limit.",
              correct: true,
              explanation: "A transaction allows 100 callouts. A full batch of 200 orders can never finish.",
            },
            {
              label: "It runs DML (update o) before the next callout in the same transaction.",
              correct: true,
              explanation: "After DML, a later callout in the same transaction throws 'You have uncommitted work pending'. The second loop pass would fail even if the other limits were fixed.",
            },
            {
              label: "Each callout may wait 120 seconds, which is also the total callout time a whole transaction is allowed.",
              correct: true,
              explanation: "The cumulative timeout for all callouts in a transaction is 120 seconds. One slow SAP response uses all of it, so the next callout fails.",
            },
            {
              label: "The class needs to be declared global because the trigger enqueues it from another namespace.",
              explanation: "Trigger and class are in the same namespace. Access modifiers aren't the problem here.",
            },
            {
              label: "Queueable classes can't make callouts, so the SAP request needs to move into an @future method.",
              explanation: "Queueables can make callouts when they implement Database.AllowsCallouts, which this one does.",
            },
          ],
        },
        {
          id: "bfm-1-rollback",
          kind: "single",
          points: 10,
          prompt:
            "The LimitException is thrown on the second approved order. What happened to the first order's Credit_Status__c update, the first PaymentCaptureJob, and SAP's records of both credit checks?",
          options: [
            {
              label: "The update and the first capture job are rolled back with the transaction; SAP still keeps both credit checks.",
              correct: true,
              explanation:
                "A LimitException can't be caught, so the whole transaction rolls back, including DML and jobs enqueued in it. Callouts already made are outside Salesforce and are not undone: SAP has two credit checks for orders Salesforce now shows as untouched.",
            },
            {
              label: "The update is saved because DML is committed before the exception; the capture job is dropped and SAP rolls back.",
              explanation: "Apex doesn't commit part of a transaction that ends in an unhandled exception, and Salesforce can't roll back another system.",
            },
            {
              label: "Everything is rolled back, including SAP, because the callout joined the Apex transaction.",
              explanation: "HTTP callouts don't take part in the Apex transaction. External side effects stay.",
            },
            {
              label: "The update is rolled back, but the first capture job still runs because enqueueJob queues it immediately.",
              explanation: "Enqueued jobs are only queued when the transaction commits. A rollback discards them.",
            },
          ],
        },
        {
          id: "bfm-1-triage",
          kind: "order",
          points: 15,
          prompt: "Put your first moves in the right order.",
          options: [
            {
              label: "Flip the custom-metadata kill switch so new orders are saved as Pending and no jobs are enqueued.",
              explanation: "Contain first: every minute the broken job runs, it creates more half-processed orders and orphaned SAP checks.",
            },
            {
              label: "List every order left in Pending or with a failed job since 02:00.",
              explanation: "Once the bleeding stops, size the damage so the replay covers exactly the affected orders.",
            },
            {
              label: "Deploy the fix: one callout batch under the limits per execution, callouts before DML, and a single chained job.",
              explanation: "Fix forward only after containment, so the fix isn't racing new failures.",
            },
            {
              label: "Replay the stuck orders through the fixed job in controlled batches.",
              explanation: "Replaying before the fix would fail again; replaying in batches keeps you under the gateway's rate.",
            },
            {
              label: "Reconcile against SAP and the gateway for orders whose callouts ran before a rollback.",
              explanation: "Rollbacks left external records with no Salesforce trace. They must be matched last, once Salesforce is consistent.",
            },
          ],
        },
      ],
      next: "bfm-2",
      lesson: "An uncatchable limit rolls back everything in Salesforce and nothing outside it. Design async work so a failure leaves both sides consistent.",
    },
    {
      id: "bfm-2",
      title: "02:31 · The payment gateway",
      minutes: 8,
      briefing: `The team rewired payments: the order flow now publishes one \`Payment_Request__e\` platform event per approved order, and a platform event trigger hands batches to a Queueable that calls the gateway.

Two new problems. Finance reports captures for orders that don't exist in Salesforce. And the gateway has started answering \`429 Too Many Requests\` at its contracted 50 requests per second, while 180,000 captures are waiting.`,
      evidence: {
        lang: "apex",
        source: `// Order service, inside the same transaction that inserts the order
EventBus.publish(new Payment_Request__e(Order_Id__c = o.Id, Amount__c = o.Total__c));
// Payment_Request__e publish behavior: Publish Immediately

trigger PaymentRequestTrigger on Payment_Request__e (after insert) {
  Integer failures = PaymentService.capture(Trigger.new);   // enqueues the callout job
  if (failures > 0) throw new EventBus.RetryableException('gateway busy');
}`,
      },
      items: [
        {
          id: "bfm-2-phantom",
          kind: "single",
          points: 10,
          prompt: "Why is the gateway charging orders that don't exist in Salesforce?",
          options: [
            {
              label: "Publish Immediately sends the event even when the order's transaction later rolls back; it should be Publish After Commit.",
              correct: true,
              explanation: "With Publish Immediately the event goes out at once, whatever happens to the transaction. Publish After Commit only delivers it if the order is actually saved.",
            },
            {
              label: "Platform events are delivered at least twice by design, so every capture is duplicated unless the trigger deduplicates by replay ID.",
              explanation: "Delivery can repeat on retry, but that explains duplicates of real orders, not charges for orders that were never saved.",
            },
            {
              label: "The trigger runs as the Automated Process user, who can't see the orders, so it creates new ones.",
              explanation: "The running user affects record access, but the trigger doesn't create orders. The orders were rolled back.",
            },
            {
              label: "EventBus.publish inside a trigger is asynchronous, so it runs before the order insert and uses a temporary id.",
              explanation: "The order id exists once the insert runs. The problem is that the event survives when the insert is rolled back.",
            },
          ],
        },
        {
          id: "bfm-2-retry",
          kind: "multi",
          points: 15,
          prompt: "About PaymentRequestTrigger as written, select every statement that is true.",
          options: [
            {
              label: "Throwing RetryableException resends the whole batch, so events already captured in it are processed again unless capture is idempotent.",
              correct: true,
              explanation: "The retry redelivers the batch from the start. Without an idempotency key, successful captures in the batch are charged again.",
            },
            {
              label: "After the ninth retry the trigger moves to an error state and stops processing new events until someone fixes and saves it.",
              correct: true,
              explanation: "The trigger runs at most 10 times (the first run plus 9 retries). Then it goes into an error state, and events published while it is in that state aren't resent to it.",
            },
            {
              label: "Unless a PlatformEventSubscriberConfig sets a different running user, the trigger runs as the Automated Process user.",
              correct: true,
              explanation: "Platform event triggers run as the Automated Process system user by default. A subscriber configuration can set the running user and batch size.",
            },
            {
              label: "Retrying with RetryableException resends only the events that failed, not the whole batch.",
              explanation: "It resends the batch. Use setResumeCheckpoint to resume after the last good event instead.",
            },
            {
              label: "Events stay on the event bus forever, so nothing published during an outage can be lost.",
              explanation: "High-volume platform events are kept for 72 hours. A trigger in error state also skips events published meanwhile.",
            },
            {
              label: "The trigger could call the gateway directly, because platform event triggers already run asynchronously.",
              explanation: "Apex triggers, including platform event triggers, can't make callouts. The callout has to go through async Apex such as a Queueable.",
            },
          ],
        },
        {
          id: "bfm-2-decision",
          kind: "single",
          points: 15,
          prompt: "You have 3 hours before the storefront's next traffic peak. How do you clear 180,000 captures through a gateway capped at 50 requests per second?",
          options: [
            {
              label: "Stage captures in a table and drain it with a self-chaining Queueable at a governed rate, with an idempotency key per order.",
              score: 15,
              next: "bfm-3a",
              consequence:
                "The drain runs at a steady 45 captures per second. The gateway stops returning 429s and the backlog shrinks on schedule. Then finance calls about the first half hour of the night.",
              explanation:
                "A governed drain stays under the gateway's rate and an idempotency key makes retries safe. It also takes capture off the event trigger's retry path.",
            },
            {
              label: "Raise the subscriber batch size to 2,000 and run more parallel capture jobs, so the 180,000-capture backlog clears well before the peak.",
              score: 0,
              next: "bfm-3b",
              consequence:
                "Throughput triples for four minutes. Then the gateway answers almost everything with 429, your retries resend whole batches, and its fraud system locks GlobalMart's API key for 30 minutes.",
              explanation: "More parallelism against a hard rate limit only produces more 429s and retries, which without idempotency become duplicate charges.",
            },
            {
              label: "Move capture to a scheduled Batch Apex job every 15 minutes with a scope of 2,000, one callout per record.",
              score: 3,
              next: "bfm-3b",
              consequence:
                "Every execute() dies at its 101st callout and rolls back. The few captures that did go out before each rollback are now invisible to Salesforce, and the backlog keeps growing.",
              explanation: "A batch execute() is one transaction with a limit of 100 callouts, so a scope of 2,000 with one callout per record can never succeed.",
            },
            {
              label: "Disable the trigger and ask the finance team to capture the backlog by hand in the gateway's portal tonight.",
              score: 0,
              fatal: true,
              next: "bfm-3b",
              consequence:
                "Finance captures about 900 orders before the morning. 179,000 authorisations start expiring and the head of finance escalates to the CEO.",
              explanation: "Manual capture of 180,000 payments is impossible in hours. Authorisations expire and the revenue is lost. A critical call.",
            },
          ],
        },
      ],
      lesson: "Publish After Commit for events that describe saved data, idempotency keys for anything that moves money, and a governed rate for any external limit.",
    },
    {
      id: "bfm-3a",
      title: "04:10 · Duplicates in the ledger",
      minutes: 7,
      briefing: `Even with the drain under control, the first 30 minutes of the night left damage: finance says some customers were charged twice before the fix. Every capture is recorded in \`Payment__c\`, which has a lookup to \`Order__c\` and the gateway's \`Capture_Id__c\`.

You need the list of affected orders, then a refund job that can't make things worse.`,
      items: [
        {
          id: "bfm-3a-soql",
          kind: "single",
          points: 10,
          prompt: "Which query is valid SOQL and returns each order captured more than once today?",
          options: [
            {
              label: "SELECT Order__c, COUNT(Id) n FROM Payment__c WHERE CreatedDate = TODAY GROUP BY Order__c HAVING COUNT(Id) > 1",
              correct: true,
              explanation: "Aggregate conditions belong in HAVING, after GROUP BY, and HAVING must use the aggregate function itself.",
            },
            {
              label: "SELECT Order__c, COUNT(Id) n FROM Payment__c WHERE CreatedDate = TODAY AND COUNT(Id) > 1 GROUP BY Order__c ORDER BY Order__c",
              explanation: "Aggregate functions can't be used in WHERE. This query fails to compile.",
            },
            {
              label: "SELECT Order__c, COUNT(Id) n FROM Payment__c WHERE CreatedDate = TODAY GROUP BY Order__c HAVING n > 1",
              explanation: "SOQL doesn't allow an alias in HAVING; you must repeat COUNT(Id).",
            },
            {
              label: "SELECT COUNT() FROM Payment__c WHERE CreatedDate = TODAY GROUP BY Order__c HAVING COUNT() > 1",
              explanation: "COUNT() without a field can't be combined with GROUP BY.",
            },
          ],
        },
        {
          id: "bfm-3a-refund",
          kind: "multi",
          points: 15,
          prompt: "Select everything the refund job must do to be safe to run, and safe to run again.",
          options: [
            {
              label: "Refund by the gateway's capture id with an idempotency key derived from it, so a rerun can't refund twice.",
              correct: true,
              explanation: "The refund call itself must be idempotent: reruns after a timeout are certain on a night like this.",
            },
            {
              label: "Process the refunds in chained Queueables sized to stay under 100 callouts per execution.",
              correct: true,
              explanation: "Each execution is a transaction with the 100-callout limit, and chaining keeps the rate governed.",
            },
            {
              label: "Make all of an execution's callouts before its DML, then record the results.",
              correct: true,
              explanation: "A callout after DML in the same transaction fails with 'uncommitted work pending'.",
            },
            {
              label: "Fire one @future(callout=true) method per duplicate from a single loop so all refunds run in parallel.",
              explanation: "A transaction can call at most 50 future methods, and uncontrolled parallel refunds would hit the gateway's rate limit again.",
            },
            {
              label: "Delete the duplicate Payment__c records first so finance reports balance before the refunds go out.",
              explanation: "Deleting evidence before refunding loses the capture ids you need to refund and audit.",
            },
          ],
        },
      ],
      next: "bfm-4",
      lesson: "Compensating actions (refunds) need the same discipline as the action they undo: idempotent, governed, auditable.",
    },
    {
      id: "bfm-3b",
      title: "04:10 · The gateway blocks GlobalMart",
      minutes: 7,
      briefing: `The gateway has suspended GlobalMart's API key for 30 minutes after the 429 storm. Finance now counts **4,800** customers charged two or more times, and social media has noticed.

When the key comes back you get one chance to stop the duplicates and start refunds.`,
      items: [
        {
          id: "bfm-3b-root",
          kind: "single",
          points: 10,
          prompt: "What turned retries into duplicate charges?",
          options: [
            {
              label: "Capture requests carried no idempotency key, so every retry after a timeout or 429 was a brand-new capture.",
              correct: true,
              explanation: "Without an idempotency key the gateway can't tell a retry from a new charge. Retries are certain at scale, so this is the root cause.",
            },
            {
              label: "The gateway double-charges whenever it returns 429 Too Many Requests, which is a known defect on the gateway's side.",
              explanation: "A 429 means the request was refused. The duplicates came from requests that did go through and were sent again.",
            },
            {
              label: "Platform events are delivered exactly once, so the duplicates must come from customers pressing Buy twice.",
              explanation: "Event triggers can run again on retry, so a batch can be processed more than once.",
            },
            {
              label: "The Queueable ran under the Automated Process user, which bypasses duplicate rules on Payment__c.",
              explanation: "Duplicate rules don't apply to this problem: the duplicates are charges at the gateway, not Salesforce records.",
            },
          ],
        },
        {
          id: "bfm-3b-recover",
          kind: "multi",
          points: 15,
          prompt: "The key comes back in 5 minutes. Select everything you must have in place before capture restarts.",
          options: [
            {
              label: "Send an idempotency key per order with every capture and refund request.",
              correct: true,
              explanation: "Without it, the restart reproduces the duplicates.",
            },
            {
              label: "Drain captures at a governed rate below the gateway's 50 requests per second.",
              correct: true,
              explanation: "Bursting into a hard limit is what got the key suspended.",
            },
            {
              label: "Keep capture off the event trigger's RetryableException path, so a busy gateway can't replay whole batches.",
              correct: true,
              explanation: "Whole-batch retries replay captures that already succeeded.",
            },
            {
              label: "Raise the platform event trigger batch size so fewer retries are needed.",
              explanation: "Bigger batches mean each retry replays more captures.",
            },
            {
              label: "Ask the gateway to raise the limit to 500 requests per second for the night.",
              explanation: "You can't count on a vendor changing a contract in five minutes, and it doesn't fix the duplicates.",
            },
          ],
        },
      ],
      next: "bfm-4",
      lesson: "At scale every request is retried sooner or later. If a retry can move money twice, the design is broken before the first outage.",
    },
    {
      id: "bfm-4",
      title: "06:00 · The post-incident review",
      minutes: 6,
      briefing: `The storefront survived the night. The CTO wants the design that makes next year boring, and asks about one number from the night: GlobalMart has **900** Salesforce user licences, and the old design ran one Queueable per order for **410,000** orders in 24 hours.`,
      items: [
        {
          id: "bfm-4-limit",
          kind: "single",
          points: 10,
          prompt: "What would have happened to async Apex with one job per order for 410,000 orders in 24 hours?",
          options: [
            {
              label: "Async calls start failing after about 250,000 executions in the rolling 24 hours, the greater of 250,000 or 200 per licence.",
              correct: true,
              explanation: "The org-wide daily limit on async Apex executions (batch, Queueable, future, scheduled) is 250,000 or 200 times the user licences, whichever is greater. 900 × 200 = 180,000, so 250,000 applies.",
            },
            {
              label: "Async calls start failing after 180,000 executions in the rolling 24 hours, because the limit is exactly 200 per user licence.",
              explanation: "The licence count only matters when 200 per licence is more than 250,000.",
            },
            {
              label: "Nothing: Queueable jobs have no daily limit, only Batch Apex and future methods do.",
              explanation: "Queueable executions count toward the same daily async limit.",
            },
            {
              label: "Jobs over 50,000 an hour are delayed to the next hour but none fail, since the limit resets hourly.",
              explanation: "The limit is a rolling 24-hour count, and calls beyond it fail.",
            },
          ],
        },
        {
          id: "bfm-4-design",
          kind: "single",
          points: 10,
          prompt: "Which design should GlobalMart adopt for order payment capture?",
          options: [
            {
              label: "An outbox: the order and a capture request commit together; a governed consumer calls the gateway with idempotency keys.",
              correct: true,
              explanation: "The outbox ties the request to the saved order, the consumer controls rate and retries, and idempotency makes retries harmless.",
            },
            {
              label: "Call the gateway synchronously from the order trigger, so the customer sees the payment result on the confirmation page immediately.",
              explanation: "Triggers can't make synchronous callouts, and coupling order saves to a gateway's latency fails at peak.",
            },
            {
              label: "Buy more licences to raise the async limit, and keep one Queueable per order.",
              explanation: "Licences don't fix the rate limit, the rollback gaps or the missing idempotency.",
            },
            {
              label: "Keep platform events, but switch every publish to Publish Immediately so payments start sooner.",
              explanation: "That reintroduces charges for orders that roll back.",
            },
          ],
        },
      ],
      lesson: "Peak-proof integrations are boring on purpose: an outbox, a governed consumer, idempotency everywhere, and limits you have done the maths on.",
    },
  ],
};

export default trial;
