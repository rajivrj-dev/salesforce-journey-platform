import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "ai-erp-flow-retry",
  context: `GlobalMart asked an AI assistant to "build a Flow that sends paid orders to the ERP, and retry if it fails". It generated a record-triggered Flow with a neat fault path and a retry counter capped at 3, so it "can't loop forever". It passed UAT against the ERP sandbox, which always answers in under a second.

Two weeks after go-live, the warehouse ships some orders two or three times. It only happens on busy afternoons.`,
  evidence: [
    {
      kind: "steps",
      title: "Flow: Order_Send_To_ERP (record-triggered, after save, Run Asynchronously path)",
      steps: [
        "Start: Order__c updated, Status__c changed to Paid",
        "Assignment: retryCount = 0",
        "HTTP Callout: POST {ERP}/orders with the order's lines and totals (no unique reference)",
        "On success: update Order__c.ERP_Status__c = Sent",
        "Fault path: Assignment retryCount = retryCount + 1",
        "Decision: retryCount < 3 → go back to HTTP Callout; otherwise update ERP_Status__c = Failed",
      ],
    },
    {
      kind: "table",
      title: "ERP order log for Salesforce order GM-204117",
      columns: ["ERP time", "ERP order", "Processing time", "Result"],
      rows: [
        ["14:02:01", "SO-88120", "13.4 s", "Created"],
        ["14:02:15", "SO-88121", "12.9 s", "Created"],
        ["14:02:29", "SO-88122", "11.8 s", "Created"],
      ],
    },
    {
      kind: "code",
      title: "Flow fault message in Salesforce (each attempt)",
      lang: "text",
      source: `An error occurred with the HTTP callout: Read timed out
ERP_Status__c = Failed after 3 attempts`,
    },
  ],
  task: "Find why orders ship more than once before the next busy afternoon.",
  prompt: "What is causing the duplicate shipments?",
  options: [
    {
      label: "Record-triggered Flows can't make callouts, so a backup job is resending them",
      verdict: "wrong",
      explanation: "Record-triggered Flows can make callouts on the asynchronous path, which is exactly what this Flow uses. The ERP log shows the Flow's own calls arriving.",
    },
    {
      label: "The retry counter never increments, so the Flow loops until it hits its element limit",
      verdict: "wrong",
      explanation: "The counter works: the log shows exactly three calls and then Failed. The loop is bounded. The problem is what each call does.",
    },
    {
      label: "A slow ERP creates the order after Salesforce stops waiting, and each retry creates another",
      verdict: "best",
      explanation: "When the ERP takes longer than the callout timeout, Salesforce sees a failure but the ERP finishes and creates the order. The retry sends the same order again with nothing to say it is a repeat, so the ERP creates a new one each time.",
    },
    {
      label: "Bulk updates of hundreds of orders overrun the per-transaction callout limit, and failed ones are re-sent",
      verdict: "possible",
      explanation: "Callout limits are worth checking for bulk updates, but this log is one order sent three times on a normal afternoon. The duplicates come from retrying a call that isn't safe to repeat.",
    },
  ],
  reveal: {
    whatBreaks: [
      "Any time the ERP takes longer than the callout timeout: busy afternoons, month-end, ERP patching. The sandbox never did, so UAT never saw it.",
      "A timeout doesn't mean the request failed. It means Salesforce stopped waiting. The ERP may have finished the work.",
      "Immediate retries hit the ERP while it is already slow, adding load at the worst moment.",
      "The order is marked Failed in Salesforce while three ERP orders exist, so the two systems disagree and nobody is alerted.",
    ],
    saferDesign: {
      summary: "Make the call safe to repeat, then retry with a delay. Send the Salesforce order number as an idempotency key and have the ERP upsert on it, so a repeat returns the existing ERP order instead of creating one. Move retries off the record save: publish an event or enqueue a Queueable that retries with backoff (for example 1, 5 and 15 minutes), records each attempt, and alerts support after the last one.",
      code: {
        lang: "http",
        source: `PUT {ERP}/orders/by-external-ref/GM-204117
Idempotency-Key: GM-204117
Content-Type: application/json

{ "externalRef": "GM-204117", "lines": [...], "total": 249.00 }

200 OK   { "erpOrder": "SO-88120", "created": false }   // repeat: same order returned`,
      },
    },
    tradeoffs: [
      "The fix needs an ERP change (upsert on an external reference). If the ERP team can't do it soon, add a check-before-create call (GET by reference) as a stopgap and accept the extra round trip.",
      "Raising the timeout hides the symptom on most days and makes each Flow interview hold resources longer. Timeouts should be tuned, not used as the fix.",
      "Low-code tools make retries easy to draw. Whether a retry is safe is a property of the receiving system, not the Flow.",
    ],
    takeaway: "Never retry a call that creates something unless the receiver can recognise a repeat. A timeout is 'unknown', not 'failed'.",
    readNext: [
      { href: "/deep-dive/idempotency-and-retries", label: "Idempotency and retries" },
      { href: "/errors/callout-read-timed-out", label: "Read timed out" },
      { href: "/war-rooms/customers-charged-twice", label: "War room: customers charged twice" },
    ],
  },
};
