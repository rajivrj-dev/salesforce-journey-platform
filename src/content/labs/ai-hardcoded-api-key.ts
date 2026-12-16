import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "ai-hardcoded-api-key",
  context: `GlobalMart is adding a shipping-rate service. A developer asked an AI assistant for "Apex to call the RateHub API with our key". The code works and is waiting for your architecture sign-off.

While reviewing, you notice the same class was already pushed to the team's Git repository, which 40 contractors can read, and deployed to two sandboxes.`,
  evidence: [
    {
      kind: "code",
      title: "RateHubClient.cls (generated)",
      lang: "apex",
      source: `public with sharing class RateHubClient {
  private static final String API_KEY = 'rh_live_7f3a9c...';   // production key
  private static final String BASE = 'https://api.ratehub.example/v2';

  public static Decimal quote(String postcode, Decimal kg) {
    HttpRequest req = new HttpRequest();
    req.setEndpoint(BASE + '/quote?postcode=' + postcode + '&kg=' + kg);
    req.setHeader('Authorization', 'Bearer ' + API_KEY);
    req.setMethod('GET');
    HttpResponse res = new Http().send(req);
    return (Decimal) ((Map<String, Object>) JSON.deserializeUntyped(res.getBody())).get('rate');
  }
}`,
    },
    {
      kind: "table",
      title: "Where the key now lives",
      columns: ["Place", "Who can read it"],
      rows: [
        ["Git repository", "40 contractors, CI system"],
        ["2 sandboxes", "Anyone with View Setup or Author Apex"],
        ["Remote Site Setting", "Allows api.ratehub.example from any Apex"],
      ],
    },
  ],
  task: "Decide what must happen before this ships.",
  prompt: "Which plan do you sign off?",
  options: [
    {
      label: "Move the key into a protected Custom Metadata record and read it from there",
      verdict: "possible",
      explanation: "Better than code, but protected custom metadata only hides values from subscriber orgs of a managed package. In your own org admins and deployments can still read it, and the leaked key stays valid.",
    },
    {
      label: "Remove the key from the latest commit and keep the code otherwise as it is",
      verdict: "wrong",
      explanation: "The key is still in Git history and in two sandboxes. Removing it from the latest version doesn't un-leak it.",
    },
    {
      label: "Encrypt the key with Shield Platform Encryption in a custom field and decrypt it in Apex",
      verdict: "wrong",
      explanation: "Shield protects data at rest, but anyone with field access still sees the plain value, and Apex that decrypts it can be copied. It also leaves the leaked key active.",
    },
    {
      label: "Rotate the key now, then call through a Named Credential with an External Credential per environment",
      verdict: "best",
      explanation: "The key is already exposed, so it must be revoked. A Named Credential keeps the secret out of code and metadata, injects the auth header for you, and lets each sandbox use its own test key.",
    },
  ],
  reveal: {
    whatBreaks: [
      "Anyone who can read the repo or the sandboxes can use GlobalMart's production key, and the bill and rate limits are GlobalMart's.",
      "Every sandbox calls the live service, so tests make real, billed calls.",
      "Rotating a hard-coded key means a code deployment, so teams put it off.",
      "The endpoint built from unencoded postcode input lets odd characters change the request.",
    ],
    saferDesign: {
      summary: "Revoke the leaked key with RateHub. Create an External Credential holding the key (granted only to the integration permission set) and a Named Credential for the base URL. Sandboxes get their own credential values after refresh. Encode query parameters.",
      code: {
        lang: "apex",
        source: `HttpRequest req = new HttpRequest();
req.setEndpoint('callout:RateHub/quote?postcode='
  + EncodingUtil.urlEncode(postcode, 'UTF-8') + '&kg=' + kg);
req.setMethod('GET');   // the Named Credential adds the Authorization header`,
      },
    },
    tradeoffs: [
      "Named Credentials add setup per environment, which belongs in the post-refresh checklist.",
      "Scan repos for secrets in CI so the next one is caught before it's pushed.",
      "AI assistants often inline secrets because the prompt contained one. Never paste real keys into a prompt.",
    ],
    takeaway: "A leaked secret is rotated first and stored properly second. In Salesforce, callout secrets live in Named and External Credentials.",
    readNext: [
      { href: "/decisions/where-to-store-integration-secrets", label: "Decision: where to store integration secrets" },
      { href: "/deep-dive/named-credentials-explained", label: "Named Credentials explained" },
    ],
  },
};
