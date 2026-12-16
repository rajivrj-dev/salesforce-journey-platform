import type { Question, QuestionChoice } from "./types";

const ok = (label: string, explanation: string): QuestionChoice => ({ label, correct: true, explanation });
const no = (label: string, explanation: string): QuestionChoice => ({ label, correct: false, explanation });

/** Intermediate: code reviews of GlobalMart's Apex, triggers, tests and LWC, written the way real project code looks. */
export const questions: Question[] = [
  {
    id: "dev-int-001",
    difficulty: "Intermediate",
    level: "platform-developer-1",
    topics: ["Apex", "Integration"],
    title: "The settings query",
    scenario:
      "GlobalMart's config class worked for a year. Last week an admin added a second custom metadata record called Sandbox_Settings, pointing to the ERP test system. Since then, some production payments are sent to the test endpoint.",
    code: {
      lang: "apex",
      source:
        "public static Payment_Setting__mdt getSettings() {\n    if (settings == null) {\n        settings = [SELECT Base_URL__c, Is_Active__c, Log_Level__c\n                    FROM Payment_Setting__mdt\n                    LIMIT 1];\n    }\n    return settings;\n}",
    },
    prompt: "What's the bug?",
    choices: [
      no("The static variable caches a stale record across transactions", "Static variables live for one transaction only. The cache isn't what picks the wrong record."),
      ok("LIMIT 1 with no filter returns an arbitrary record", "Right. With two records, the result isn't guaranteed. Query by DeveloperName, or use Payment_Setting__mdt.getInstance('Production')."),
      no("Custom metadata can't be queried with SOQL, so it reads a cached copy", "Custom metadata can be queried with SOQL, and it doesn't count toward the query limit."),
      no("The admin's new record was created in production by mistake", "It may not belong there, but the code should never depend on there being exactly one record."),
    ],
    takeaway: "Never write LIMIT 1 to mean \"the one record\". Ask for the record you want by name.",
  },
  {
    id: "dev-int-002",
    difficulty: "Intermediate",
    level: "platform-developer-1",
    topics: ["Triggers", "Apex"],
    title: "Only the first 200 orders get a tax code",
    scenario:
      "A developer added a recursion guard to the Order trigger handler. Single saves work. An Apex batch that inserts 1,000 Orders in one DML statement leaves 800 of them without a tax code.",
    code: {
      lang: "apex",
      source:
        "public class OrderTriggerHandler {\n    private static Boolean hasRun = false;\n\n    public static void beforeInsert(List<Order__c> orders) {\n        if (hasRun) return;\n        hasRun = true;\n        TaxService.assignTaxCodes(orders);\n    }\n}",
    },
    prompt: "Why are 800 Orders missed?",
    choices: [
      no("Before-insert triggers can only change the first 200 records", "Triggers can change every record in Trigger.new. The guard is what stops the work."),
      no("TaxService hits a governor limit after 200 records and fails silently", "A limit error would throw and roll back the whole insert, not skip 800 rows."),
      ok("The trigger runs per 200-record chunk; the flag skips the rest", "Right. One DML of 1,000 records runs the trigger five times in one transaction. Guard by record Id (a static Set of processed Ids), not with one Boolean."),
      no("Static variables are reset between chunks, so the flag has no effect", "The opposite: they persist for the whole transaction, which is the bug."),
    ],
    takeaway: "A Boolean recursion flag breaks bulk operations. Track processed record Ids instead.",
  },
  {
    id: "dev-int-003",
    difficulty: "Intermediate",
    level: "platform-developer-1",
    topics: ["Testing"],
    title: "The test that depends on production",
    scenario: "The payment service test passes in the developer's sandbox but fails in the production deployment validation.",
    code: {
      lang: "apex",
      source:
        "@TestSetup\nstatic void setup() {\n    insert new Order__c(Name = 'Test Order', Amount__c = 1000);\n    Payment_Setting__mdt s = new Payment_Setting__mdt(\n        DeveloperName = 'Test_Settings', Is_Active__c = true);\n}\n\n@isTest\nstatic void processesPayment() {\n    Test.setMock(HttpCalloutMock.class, new GatewayMock());\n    Order__c o = [SELECT Id FROM Order__c LIMIT 1];\n    Test.startTest();\n    String paymentId = PaymentService.processPayment(o.Id, 1000, 'USD');\n    Test.stopTest();\n    System.assertNotEquals(null, paymentId);\n}",
    },
    prompt: "What's the most likely reason it fails in production?",
    choices: [
      ok("It reads the org's real settings, which are inactive", "Right. Custom metadata can't be inserted with DML, and this one isn't even passed in. The service returns null when inactive. Inject settings through a test-visible setter instead."),
      no("Tests can't make HTTP callouts, even with a mock", "With Test.setMock, callouts are allowed and return the mock response."),
      no("@TestSetup data isn't visible to the test method", "It is. That's the point of @TestSetup."),
      no("Order__c needs an Account, so the insert fails in production", "That would also fail in the sandbox, where the test passes."),
    ],
    takeaway: "Tests that read real custom metadata test the org, not the code. Make configuration injectable.",
  },
  {
    id: "dev-int-004",
    difficulty: "Intermediate",
    level: "platform-developer-1",
    topics: ["LWC"],
    title: "The log table that's always empty",
    scenario: "The integration console shows a Sync button and a datatable of recent logs. Syncing works, but the table never shows a row, even though Integration_Log__c has thousands of records.",
    code: {
      lang: "javascript",
      source:
        "import { LightningElement, track } from 'lwc';\nimport syncMaterials from '@salesforce/apex/ErpIntegrationController.syncMaterials';\n\nexport default class ErpConsole extends LightningElement {\n    @track isLoading = false;\n    @track logs = [];\n    columns = [/* Level, Message, Timestamp */];\n\n    handleSync() {\n        this.isLoading = true;\n        syncMaterials()\n            .then(() => this.showToast('Success', 'Synced', 'success'))\n            .finally(() => { this.isLoading = false; });\n    }\n}",
    },
    prompt: "Why is the table empty?",
    choices: [
      no("The user lacks read access on Integration_Log__c", "An access problem would throw an error. Here nothing asks for the logs."),
      no("@track arrays don't re-render when they change", "@track does make array changes reactive. The array is just never filled."),
      no("lightning-datatable needs key-field set to Id with a capital I", "A key-field mismatch causes row selection bugs, not an empty table."),
      ok("Nothing ever calls getRecentLogs to load the rows", "Right. Wire getRecentLogs (or call it in connectedCallback) and call refreshApex after each sync so new rows appear."),
    ],
    takeaway: "When a UI shows nothing, first check that anything actually loads the data.",
  },
  {
    id: "dev-int-005",
    difficulty: "Intermediate",
    level: "platform-developer-1",
    topics: ["LWC", "Apex"],
    title: "Process Payment on the Order page",
    scenario:
      "The payment component is added to the Order record page. Clicking Process Payment always fails with \"Invalid id\". The Apex method works when called from Anonymous Apex with a real Order Id.",
    code: {
      lang: "javascript",
      source:
        "export default class PaymentPanel extends LightningElement {\n    amount;\n    currencyCode = 'USD';\n\n    handleProcessPayment() {\n        processPayment({ orderId: this.orderId, amount: this.amount,\n                         currencyCode: this.currencyCode })\n            .then(/* ... */);\n    }\n}",
    },
    prompt: "What's missing?",
    choices: [
      no("The Apex method must be annotated cacheable=true", "cacheable is for read-only methods. A payment changes data and must not be cacheable."),
      ok("An @api recordId property to receive the page's Id", "Right. Record pages set @api recordId automatically. Use it as the orderId, and load the amount from the record instead of trusting the client."),
      no("The component must be wrapped in an Aura component to get the Id", "LWCs get recordId directly on record pages."),
      no("The target lightning__RecordPage is missing from the meta file", "Then the component couldn't be placed on the page at all."),
    ],
    takeaway: "On record pages, declare @api recordId. Undefined parameters reach Apex as null.",
  },
  {
    id: "dev-int-006",
    difficulty: "Intermediate",
    level: "platform-developer-1",
    topics: ["Apex", "SOQL"],
    title: "Order lines and the 101st query",
    scenario: "Saving an order with 150 lines through the checkout API fails with `System.LimitException: Too many SOQL queries: 101`.",
    code: {
      lang: "apex",
      source:
        "for (Order_Line__c line : lines) {\n    Product2 p = [SELECT Id, Tax_Class__c FROM Product2\n                  WHERE Id = :line.Product__c];\n    line.Tax_Class__c = p.Tax_Class__c;\n}",
    },
    prompt: "What's the right fix?",
    choices: [
      no("Move the loop into a @future method, which has higher limits", "Async limits are higher, but one query per line still breaks on a big enough order, and the tax would arrive late."),
      no("Wrap the query in a try/catch so one failure doesn't stop the save", "A LimitException can't be caught."),
      ok("Collect the Ids, query once into a Map, then loop", "Right. One query for all lines: Map<Id, Product2> by Id, then read from the map inside the loop."),
      no("Add LIMIT 1 to the query so it uses fewer resources", "It still runs one query per line. The count is the problem, not the size."),
    ],
    takeaway: "No SOQL or DML inside loops. Set of Ids → one query → Map → loop.",
  },
  {
    id: "dev-int-007",
    difficulty: "Intermediate",
    level: "platform-developer-1",
    topics: ["Triggers"],
    title: "Updating Trigger.new",
    scenario: "A developer wants to set a Status on every inserted Order and writes this. The save fails.",
    code: {
      lang: "apex",
      source:
        "trigger OrderTrigger on Order__c (before insert) {\n    for (Order__c o : Trigger.new) {\n        o.Status__c = 'New';\n    }\n    update Trigger.new;\n}",
    },
    prompt: "What's wrong?",
    choices: [
      no("Status__c must be set in an after-insert trigger", "Before triggers are the right place to set fields on the triggering records."),
      no("The loop must use Trigger.newMap because Ids aren't set yet", "In before insert, Trigger.newMap doesn't exist because records have no Ids yet."),
      no("The update must be wrapped in Database.update with allOrNone false", "The statement itself isn't allowed, whichever DML form you use."),
      ok("The update statement; before-trigger changes save themselves", "Right. Remove the update. Before-trigger changes to Trigger.new are saved with the record, at no extra DML cost."),
    ],
    takeaway: "Before triggers: just assign fields. After triggers: Trigger.new is read-only; update other records.",
  },
  {
    id: "dev-int-008",
    difficulty: "Intermediate",
    level: "platform-developer-1",
    topics: ["Apex", "Integration"],
    title: "The amount that crashes the parser",
    scenario: "The gateway's response handler throws `System.TypeException: Invalid conversion from runtime type Decimal to String` for every payment.",
    code: {
      lang: "apex",
      source:
        "// response body: {\"id\":\"PAY-8841\",\"state\":\"approved\",\"amount\":149.90}\nMap<String, Object> body =\n    (Map<String, Object>) JSON.deserializeUntyped(res.getBody());\nString paymentId = (String) body.get('id');\nString amount = (String) body.get('amount');",
    },
    prompt: "What's the best fix?",
    choices: [
      ok("Deserialize into a typed Apex class (or cast to Decimal)", "Right. JSON numbers arrive as Decimal or Integer. A small response class with JSON.deserialize gives type safety and fails clearly when the contract changes."),
      no("Ask the gateway to send amounts as strings", "You don't control a payment provider's contract, and the code should handle valid JSON."),
      no("Wrap the whole method in try/catch and log the error", "It hides the crash but still loses every payment response."),
      no("Use String.valueOf(body) and parse the amount with a regex", "Fragile, unreadable and wrong for nested or reordered JSON."),
    ],
    takeaway: "deserializeUntyped returns Objects of their JSON type. Prefer typed classes for API contracts.",
  },
  {
    id: "dev-int-009",
    difficulty: "Intermediate",
    level: "platform-developer-1",
    topics: ["Apex", "Security", "SOQL"],
    title: "The search box",
    scenario: "A Lightning component lets service agents search Orders by customer name. A penetration tester types `x' OR Name LIKE '%` and gets every Order in the org.",
    code: {
      lang: "apex",
      source:
        "@AuraEnabled(cacheable=true)\npublic static List<Order__c> search(String term) {\n    String q = 'SELECT Id, Name, Amount__c FROM Order__c ' +\n               'WHERE Customer_Name__c LIKE \\'%' + term + '%\\'';\n    return Database.query(q);\n}",
    },
    prompt: "What's the right fix?",
    choices: [
      no("Remove single quotes from the term with replace(\"'\", \"\")", "It blocks this payload but breaks real names like O'Brien, and blacklists are easy to get around."),
      no("Mark the method cacheable=false so results aren't reused", "Caching has nothing to do with injection."),
      ok("Use bind variables and run the query in user mode", "Right. Bind variables make the input data, not query text. User mode and sharing ensure agents only see Orders and fields they're allowed to."),
      no("Check in JavaScript that the term only contains letters", "Client-side checks are trivially bypassed by calling the Apex method directly."),
    ],
    takeaway: "Dynamic SOQL with user input: bind variables (or Database.queryWithBinds), plus user-mode access checks.",
  },
  {
    id: "dev-int-010",
    difficulty: "Intermediate",
    level: "platform-developer-1",
    topics: ["Apex", "Data"],
    title: "The import that reports success",
    scenario: "A nightly class imports price updates and logs \"Price import completed\". Product managers find hundreds of prices unchanged every morning, and there are no errors in any log.",
    code: {
      lang: "apex",
      source:
        "Database.update(pricesToUpdate, false);\nIntegrationLogger.info('Price import completed');",
    },
    prompt: "What's the problem?",
    choices: [
      no("allOrNone=false means nothing is committed until a later DML", "Successful rows commit normally at the end of the transaction."),
      no("Database.update can't update more than 200 records", "It can update up to 10,000 rows in one call."),
      no("The log line runs before the update finishes", "Apex DML is synchronous; the update completes before the next line."),
      ok("Partial success is on, and nobody reads the SaveResults", "Right. Loop over the returned SaveResult list, log each failed row with its errors, and alert when the failure count passes a threshold."),
    ],
    takeaway: "allOrNone=false means you own error handling. Unread SaveResults are silent data loss.",
  },
  {
    id: "dev-int-011",
    difficulty: "Intermediate",
    level: "platform-developer-1",
    topics: ["Testing", "Security"],
    title: "MIXED_DML in a test",
    scenario: "A test creates a sales user with a specific role and then an Account owned by that user. It fails with MIXED_DML_OPERATION.",
    code: {
      lang: "apex",
      source:
        "User rep = TestFactory.newUser('Sales Rep', 'West Region');\ninsert rep;\ninsert new Account(Name = 'Acme', OwnerId = rep.Id);",
    },
    prompt: "How do you fix the test?",
    choices: [
      ok("Do the Account insert inside a System.runAs block", "Right. In tests, System.runAs separates setup-object DML (User, role) from non-setup DML (Account). Also useful to test as that user."),
      no("Insert the Account first and the User second", "The order doesn't matter: any setup and non-setup DML in one transaction fails."),
      no("Annotate the test with @isTest(SeeAllData=true) and use an existing user", "It couples the test to org data and can fail in any org without that user."),
      no("Insert the User in a @future method from the test", "It works in real code but is awkward in tests and needs Test.stopTest() tricks. runAs is the standard answer."),
    ],
    takeaway: "Setup objects (User, Group, PermissionSetAssignment) plus regular records in one test: wrap one side in System.runAs.",
  },
  {
    id: "dev-int-012",
    difficulty: "Intermediate",
    level: "platform-developer-1",
    topics: ["LWC"],
    title: "Error toasts that say [object Object]",
    scenario: "When the payment fails, users see a red toast that says \"undefined\" and an error box that says \"[object Object]\".",
    code: {
      lang: "javascript",
      source:
        ".catch(error => {\n    this.error = error;\n    this.showToast('Error', error.body.message, 'error');\n})",
    },
    prompt: "Which change makes the errors readable?",
    choices: [
      no("Use console.log(error) instead of a toast", "Users never see the console, and support loses the message."),
      no("Change the Apex to throw a plain Exception instead of AuraHandledException", "Plain exceptions give users even less detail."),
      ok("Convert each error shape to a readable string", "Right. LDS and Apex errors come in several shapes. A small reduceErrors helper returns readable strings for both the toast and the template."),
      no("Wrap the call in setTimeout so the error has time to load", "The error object is complete when catch runs; the shape is the problem."),
    ],
    takeaway: "Never render a raw error object. Convert errors to strings with one shared helper.",
  },
  {
    id: "dev-int-013",
    difficulty: "Intermediate",
    level: "platform-developer-1",
    topics: ["Apex", "Security"],
    title: "Who can call this method?",
    scenario:
      "An @AuraEnabled method `refundPayment(Id orderId)` sits in a `without sharing` controller, so support agents can refund orders in any region. Any logged-in Customer Community user can also reach @AuraEnabled methods if the class is in their profile's Apex class access.",
    prompt: "What's the most important change?",
    choices: [
      no("Rename the method so it's harder to guess", "Security through obscurity: method names are visible in the page's JavaScript."),
      ok("Check a custom permission inside the method", "Right. @AuraEnabled methods are public API endpoints. Check FeatureManagement.checkPermission('Refund_Orders') and the order's state before refunding."),
      no("Switch the class to with sharing and leave the rest", "Sharing limits which records are visible, but it doesn't check who may refund."),
      no("Hide the Refund button from the community page layout", "The button isn't the API. Anyone can call the method directly."),
    ],
    takeaway: "Treat every @AuraEnabled method as a public endpoint: check who's calling, what they may do and to which record.",
  },
];
