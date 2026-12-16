import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "ai-tests-agree-with-code",
  context: `GlobalMart's new credit-check integration was built almost entirely with an AI assistant: it wrote the Apex callout **and** its tests, from the same prompt. Coverage is 98%, every test passes, and the pull request was approved.

A week after go-live, Finance finds 312 orders approved for customers the credit agency had **rejected**. The agency's logs show every call succeeded.`,
  evidence: [
    {
      kind: "code",
      title: "CreditCheck.cls (generated)",
      lang: "apex",
      source: `HttpResponse res = new Http().send(req);
if (res.getStatusCode() == 200) {
  order.Credit_Status__c = 'Approved';
} else {
  order.Credit_Status__c = 'Review';
}`,
    },
    {
      kind: "code",
      title: "CreditCheckMock.cls (generated)",
      lang: "apex",
      source: `public HttpResponse respond(HttpRequest req) {
  HttpResponse res = new HttpResponse();
  res.setStatusCode(200);
  res.setBody('{"decision":"APPROVED"}');
  return res;
}`,
    },
    {
      kind: "code",
      title: "Real agency response for a rejected customer (from their API docs)",
      lang: "json",
      source: `HTTP 200 OK
{ "decision": "DECLINED", "reasonCode": "R07", "message": "Credit limit exceeded" }`,
    },
  ],
  task: "Fix the bug, and fix how it got past review.",
  prompt: "What is the root cause you report?",
  options: [
    {
      label: "The agency should return 4xx for declines, so ask them to change their API to fit the code",
      verdict: "wrong",
      explanation: "A 200 with a business decision in the body is a common, documented design. The client must read the body; you can't make every provider change.",
    },
    {
      label: "Code and tests came from the same wrong assumption, so the mock only proved the code agreed with itself",
      verdict: "best",
      explanation: "The code treats HTTP 200 as approval. The mock, written from the same prompt, only ever returns approval, so tests could never fail. Tests need inputs from the real contract (docs, recorded samples), including declines and errors.",
    },
    {
      label: "Coverage was too low on the error branch; add a test for the 500 response to reach 100%",
      verdict: "possible",
      explanation: "Testing the error branch helps, but 100% coverage still wouldn't catch this: a decline arrives as 200 and takes the 'success' path.",
    },
    {
      label: "Callouts can't be tested reliably in Apex, so keep the code but add a manual test step before each deploy",
      verdict: "wrong",
      explanation: "HttpCalloutMock tests callouts well; the problem was what the mock returned. Manual steps would likely test only the happy path too.",
    },
  ],
  reveal: {
    whatBreaks: [
      "Any integration where the provider reports business outcomes (declined, partial, not found) inside a 200 response.",
      "When the same author, or the same AI prompt, writes both code and tests, the tests encode the same misunderstanding.",
      "Coverage and green builds give false confidence, so reviewers approve without reading the contract.",
    ],
    saferDesign: {
      summary: "Parse the body and map each documented decision. Build mocks from the provider's documented examples or recorded sandbox responses: approved, declined, referred, malformed body, timeout. Have someone other than the code's author (or a separate prompt fed with the API docs only) write the contract tests.",
      code: {
        lang: "apex",
        source: `String decision;
if (res.getStatusCode() == 200) {
  try {
    Map<String, Object> body = (Map<String, Object>) JSON.deserializeUntyped(res.getBody());
    decision = (String) body.get('decision');
  } catch (Exception e) {
    decision = null;   // malformed body: log it, then fall through to Review
  }
}
order.Credit_Status__c = decision == 'APPROVED' ? 'Approved'
  : decision == 'DECLINED' ? 'Declined'
  : 'Review';   // unknown or missing decision never auto-approves`,
      },
    },
    tradeoffs: [
      "Contract tests from real samples take effort to collect and must be refreshed when the provider's API version changes.",
      "Failing closed ('Review' for anything unexpected) slows some orders, but a wrong approval costs far more.",
      "AI is good at writing tests quickly; it's poor at knowing facts the prompt didn't contain. Feed it the contract, not just your code.",
    ],
    takeaway: "Tests that share the code's assumptions can't find the code's bugs. Test against the real contract, and fail closed on the unexpected.",
    readNext: [
      { href: "/deep-dive/apex-mocking-callouts", label: "Mocking callouts in Apex" },
      { href: "/deep-dive/idempotency-and-retries", label: "Idempotency and retries" },
    ],
  },
};
