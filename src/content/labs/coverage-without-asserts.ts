import type { LabBody } from "./types";

export const lab: LabBody = {
  slug: "coverage-without-asserts",
  context: `GlobalMart's loyalty discount class has 94% test coverage and every test passes. It was deployed last week.

Today Finance found that Gold customers have been getting 5% off instead of 15% since the deploy. Nobody understands how a bug got through "94% coverage".`,
  mentalModel: [
    {
      title: "1. Coverage counts lines run, not lines checked",
      body: "Salesforce needs **75% coverage** to deploy Apex to production. Coverage only says which lines ran during tests. A test that runs every line and checks nothing gets 100%.",
    },
    {
      title: "2. Asserts are the actual test",
      body: "`Assert.areEqual(expected, actual)` is what makes a test fail when the code is wrong. No assert, no test.",
    },
    {
      title: "3. Make your own test data",
      body: "Tests can't see org data by default. Create the records you need in the test (or a test data factory), so the test knows exactly what to expect and runs the same in every org.",
    },
    {
      title: "4. Test the cases that matter",
      body: "One test per rule: each tier, the edges (no tier set), and a bulk case with 200 records.",
    },
  ],
  evidence: [
    {
      kind: "code",
      title: "LoyaltyDiscountTest.cls",
      lang: "apex",
      source: `@IsTest(SeeAllData=true)
private class LoyaltyDiscountTest {
  @IsTest static void testDiscounts() {
    List<Order__c> orders = [SELECT Id, Account__c FROM Order__c LIMIT 5];
    Test.startTest();
    LoyaltyDiscount.apply(orders);
    Test.stopTest();
    System.debug('done');
  }
}`,
    },
    {
      kind: "code",
      title: "The bug (in LoyaltyDiscount.cls)",
      lang: "apex",
      source: `Decimal pct = tier == 'Gold' ? 0.05 : tier == 'Silver' ? 0.10 : 0;`,
    },
  ],
  task: "Make sure a bug like this fails the build next time.",
  prompt: "What change to the tests would have caught it?",
  options: [
    {
      label: "Raise the org's required coverage to 95% so more of the code is exercised",
      verdict: "wrong",
      explanation: "This class already had 94% coverage. More lines run without checks still catches nothing.",
    },
    {
      label: "Create Gold, Silver and no-tier Accounts in the test and assert each Order's discount",
      verdict: "best",
      explanation: "Own data means known inputs, and asserts on the expected 15% for Gold would have failed on the first run.",
    },
    {
      label: "Keep SeeAllData but query 200 real Orders instead of 5, to cover more cases",
      verdict: "wrong",
      explanation: "More rows run more code but still check nothing, and real data differs between orgs, so the test can pass in one and fail in another.",
    },
    {
      label: "Add a manual QA step where testers check a few discounts in the sandbox before each deploy",
      verdict: "possible",
      explanation: "Manual checks help, but they're slow and easy to skip. An assert checks it every time, for free.",
    },
  ],
  reveal: {
    whatBreaks: [
      "Any logic change: tests without asserts pass whatever the code does.",
      "SeeAllData=true tests depend on whatever records exist, so they pass in one sandbox and fail in another, or test nothing when the query returns no rows.",
      "Teams start trusting coverage numbers, so real review stops.",
    ],
    saferDesign: {
      summary: "Build the data in the test, then assert the result for each rule.",
      code: {
        lang: "apex",
        source: `@IsTest
private class LoyaltyDiscountTest {
  @IsTest static void goldGetsFifteenPercent() {
    Account gold = new Account(Name = 'Gold Co', Tier__c = 'Gold');
    insert gold;
    Order__c o = new Order__c(Account__c = gold.Id, Subtotal__c = 100);
    insert o;

    Test.startTest();
    LoyaltyDiscount.apply(new List<Order__c>{ o });
    Test.stopTest();

    o = [SELECT Discount__c FROM Order__c WHERE Id = :o.Id];
    Assert.areEqual(15, o.Discount__c, 'Gold customers get 15% off');
  }
}`,
      },
    },
    tradeoffs: [
      "Good tests take longer to write, but they're what make later changes safe and fast.",
      "A test data factory class saves repetition once you have many tests.",
      "Code review should look at the asserts, not only the coverage number.",
    ],
    takeaway: "Coverage gets you deployed. Asserts on your own test data keep you correct.",
    readNext: [
      { href: "/deep-dive/apex-test-data-and-isolation", label: "Apex test data and isolation" },
    ],
  },
};
