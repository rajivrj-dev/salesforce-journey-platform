import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "ai-payment-history-controller",
  context: `GlobalMart's customer portal (Experience Cloud) needs a "Payment history" card. A developer asked an AI assistant for an Apex controller and Lightning Web Component. The component passes the account Id from the page URL to the controller.

In the demo, a customer logged in, opened **My Account** and saw their payments. The AI added a comment explaining that \`without sharing\` "avoids permission errors for portal users". The portal user profile has access to the class.`,
  evidence: [
    {
      kind: "code",
      title: "PaymentHistoryController.cls (as generated)",
      lang: "apex",
      source: `// without sharing avoids permission errors for portal users
public without sharing class PaymentHistoryController {
    @AuraEnabled(cacheable=true)
    public static List<Payment__c> getPayments(Id accountId) {
        return [
            SELECT Id, Amount__c, Paid_On__c, Card_Last4__c, Billing_Notes__c, Account__r.Name
            FROM Payment__c
            WHERE Account__c = :accountId
            ORDER BY Paid_On__c DESC
        ];
    }
}`,
    },
    {
      kind: "table",
      title: "Portal user access (Customer Community Plus profile)",
      columns: ["Item", "Access"],
      rows: [
        ["Payment__c object", "Read"],
        ["Payment__c sharing (external default)", "Private, shared via account"],
        ["Billing_Notes__c field", "Hidden (field-level security)"],
        ["PaymentHistoryController class", "Enabled"],
      ],
    },
  ],
  task: "Review the controller before the portal goes live to 2,300 customer companies.",
  prompt: "What is the real exposure?",
  options: [
    {
      label: "Any portal user can send another account's Id and read its payments and hidden fields",
      verdict: "best",
      explanation: "Aura-enabled methods can be called directly with any parameter, not only from the component. The class ignores sharing and the query ignores field-level security, so any customer can read any customer's payments, including Billing_Notes__c.",
    },
    {
      label: "Portal users get an insufficient access error, because Payment__c is Private to them",
      verdict: "wrong",
      explanation: "`without sharing` runs the query in system context for record access, so Private sharing doesn't apply. That is why the demo 'worked'.",
    },
    {
      label: "Nothing: the component only shows fields on the layout, and the URL holds their own Id",
      verdict: "wrong",
      explanation: "The browser receives every field the method returns, shown or not, and the Id in the URL is input the user controls. Security has to be enforced in Apex.",
    },
    {
      label: "Guest visitors on the public pages can read every payment without logging in",
      verdict: "possible",
      explanation: "Only if the guest user profile is also given the class, which is worth checking. The logged-in exposure exists today whatever the guest settings are.",
    },
  ],
  reveal: {
    whatBreaks: [
      "Any logged-in customer who changes the account Id in the request (or calls the Aura endpoint from the browser console) reads another company's payments.",
      "Fields hidden by field-level security, like Billing_Notes__c, are returned anyway, because a plain SOQL query in Apex doesn't enforce FLS.",
      "`cacheable=true` can keep responses in the browser cache, so a fix to the data doesn't immediately remove what was already read.",
      "Real public incidents follow this pattern: Experience Cloud data exposed through Apex and guest or portal access that trusted the caller.",
    ],
    saferDesign: {
      summary: "Enforce access in Apex, not in the component. Run with sharing, use user mode so object, field and record access apply, and work out the account from the logged-in user instead of trusting a parameter. Return only the fields the card shows.",
      code: {
        lang: "apex",
        source: `public with sharing class PaymentHistoryController {
    public class PaymentRow {
        @AuraEnabled public Decimal amount;
        @AuraEnabled public Date paidOn;
        @AuraEnabled public String cardLast4;
    }

    @AuraEnabled(cacheable=true)
    public static List<PaymentRow> getMyPayments() {
        Id accountId = [SELECT Contact.AccountId FROM User WHERE Id = :UserInfo.getUserId()].Contact.AccountId;
        List<PaymentRow> rows = new List<PaymentRow>();
        for (Payment__c p : [
            SELECT Amount__c, Paid_On__c, Card_Last4__c FROM Payment__c
            WHERE Account__c = :accountId
            WITH USER_MODE
            ORDER BY Paid_On__c DESC LIMIT 200
        ]) {
            PaymentRow r = new PaymentRow();
            r.amount = p.Amount__c; r.paidOn = p.Paid_On__c; r.cardLast4 = p.Card_Last4__c;
            rows.add(r);
        }
        return rows;
    }
}`,
      },
    },
    tradeoffs: [
      "If an internal user needs to view a chosen account's payments, keep a separate method with its own permission check (a custom permission) rather than one method that trusts any Id.",
      "`WITH USER_MODE` throws when a field is not readable. `Security.stripInaccessible` removes the field instead. Pick based on whether a missing field should fail loudly or degrade.",
      "Account-based sharing for thousands of portal users has a cost: sharing sets and share groups scale better than per-record sharing rules for high-volume portals.",
    ],
    takeaway: "Treat every Aura or LWC Apex method as a public API. Enforce sharing, CRUD and FLS in Apex, and never trust an Id the browser sends.",
    readNext: [
      { href: "/deep-dive/apex-sharing-keywords", label: "Apex sharing keywords" },
      { href: "/deep-dive/experience-cloud-security", label: "Experience Cloud security" },
      { href: "/incidents/experience-cloud-guest-user-leaks-2023", label: "Incident: guest user data leaks" },
    ],
  },
};
