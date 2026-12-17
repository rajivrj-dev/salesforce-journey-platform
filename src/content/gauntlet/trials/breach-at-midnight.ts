import type { GauntletTrial } from "../types";

/**
 * GlobalMart war room modelled on a real public event: the August 2025 campaign in which stolen
 * OAuth tokens for a third-party sales app were used to export data from many Salesforce orgs
 * (Google Threat Intelligence, UNC6395). The GlobalMart details are illustrative.
 */
const trial: GauntletTrial = {
  slug: "breach-at-midnight",
  start: "bam-1",
  sources: [
    { label: "Google Threat Intelligence: data theft from Salesforce instances via Salesloft Drift (Aug 2025)", url: "https://cloud.google.com/blog/topics/threat-intelligence/data-theft-salesforce-instances-via-salesloft-drift" },
    { label: "Spring '26 architect highlights (External Client Apps)", url: "https://www.salesforce.com/blog/spring-26-release-architect-highlights/" },
  ],
  stages: [
    {
      id: "bam-1",
      title: "00:12 · Unusual exports",
      minutes: 8,
      briefing: `Real-Time Event Monitoring alerts on the integration user behind **DialPro Sync**, a third-party sales dialer connected to GlobalMart through a connected app with a long-lived refresh token. The vendor's normal sync reads Contacts and Tasks every 15 minutes from two fixed IP addresses.

Tonight's activity is below. The vendor's status page says nothing.`,
      evidence: {
        lang: "event log (excerpt)",
        source: `00:03:51  ApiEvent  user=dialpro.integration  ip=185.220.101.x (Tor exit)  ua=python-requests/2.32
          SELECT COUNT() FROM Account
00:03:52  ApiEvent  ... SELECT COUNT() FROM Opportunity
00:03:52  ApiEvent  ... SELECT COUNT() FROM User
00:03:53  ApiEvent  ... SELECT COUNT() FROM Case
00:05:10  ApiEvent  ... SELECT Id, CaseNumber, Subject, Description, ... FROM Case LIMIT 10000
00:09:44  BulkApiResultEvent  ... job 750... Case  rows=412,880`,
      },
      items: [
        {
          id: "bam-1-indicators",
          kind: "multi",
          points: 15,
          prompt: "Select every sign that these are stolen tokens rather than the vendor's normal sync.",
          options: [
            {
              label: "Requests come from Tor exit nodes instead of the vendor's two fixed IP addresses.",
              correct: true,
              explanation: "A vendor's servers don't move to Tor at midnight. Anonymising networks were a hallmark of the real 2025 campaign.",
            },
            {
              label: "The client identifies itself as python-requests, not the vendor's usual integration client.",
              correct: true,
              explanation: "A changed user agent on a fixed integration is a strong sign someone else is using its token.",
            },
            {
              label: "It counts rows on objects the integration never reads, then bulk-exports Cases.",
              correct: true,
              explanation: "COUNT() reconnaissance across objects followed by bulk export matches the real attack pattern, and is outside the app's normal scope of Contacts and Tasks.",
            },
            {
              label: "The integration user's password was last changed six months ago.",
              explanation: "Password age says nothing here: the attacker is using an OAuth token, not the password.",
            },
            {
              label: "Total API calls are still under the org's daily limit.",
              explanation: "Staying under limits doesn't make traffic legitimate.",
            },
          ],
        },
        {
          id: "bam-1-contain",
          kind: "single",
          points: 10,
          prompt: "What stops these stolen tokens from working right now?",
          options: [
            {
              label: "Block the DialPro connected app in Connected Apps OAuth Usage, which ends its sessions and refuses new ones.",
              correct: true,
              explanation: "Blocking the app revokes its access for every user at once and refuses new authorisations until you unblock it.",
            },
            {
              label: "Reset the integration user's password and security token, then wait for the existing session timeout to expire.",
              explanation: "A password reset doesn't reliably cut off an OAuth refresh token, and waiting for a timeout leaves the export running.",
            },
            {
              label: "Delete the Tor IP addresses from Setup > Network Access trusted IP ranges.",
              explanation: "Trusted IP ranges only skip identity verification; they don't block anyone, and the Tor addresses were never there.",
            },
            {
              label: "Delete the exported Case records so the attacker has nothing more to take.",
              explanation: "The attacker already has the export, and deleting records destroys your evidence and your customers' data.",
            },
          ],
        },
        {
          id: "bam-1-order",
          kind: "order",
          points: 15,
          prompt: "After you've cut off the tokens, put the next steps in order.",
          options: [
            {
              label: "Preserve evidence: export the event logs, login history and the app's activity before they age out.",
              explanation: "Event data has a retention window, and attackers may delete their query jobs. Secure the record first.",
            },
            {
              label: "Scope exactly which objects, fields and rows were read or exported.",
              explanation: "You can only notify, rotate and fix what you have measured.",
            },
            {
              label: "Search the exported records for secrets such as keys, passwords and tokens pasted into Case descriptions.",
              explanation: "In the real campaign the attackers hunted the stolen data for credentials to break into other systems.",
            },
            {
              label: "Rotate every secret found and notify the owners of those systems.",
              explanation: "Every credential in the stolen data must be treated as compromised.",
            },
          ],
        },
      ],
      next: "bam-2",
      lesson: "A connected app is a door with its own key. Contain at the app, preserve evidence, then follow the data to whatever else it unlocks.",
    },
    {
      id: "bam-2",
      title: "01:05 · The guest user",
      minutes: 8,
      briefing: `While scoping, the team finds a second problem on GlobalMart's public order-tracking site (Experience Cloud, no login required). The page calls the method below as the site's guest user, whose profile has access to this Apex class. There is no sign it is linked to the token theft, but it has been live for 11 months.`,
      evidence: {
        lang: "apex",
        source: `public without sharing class OrderLookupController {
  @AuraEnabled(cacheable=true)
  public static List<Order__c> find(String email) {
    return Database.query(
      'SELECT Id, Name, Total__c, Shipping_Address__c, Phone__c ' +
      'FROM Order__c WHERE Email__c = \\'' + email + '\\''
    );
  }
}`,
      },
      items: [
        {
          id: "bam-2-vulns",
          kind: "multi",
          points: 15,
          prompt: "Select every vulnerability in this code as the guest user calls it.",
          options: [
            {
              label: "SOQL injection: the email is concatenated into the query string.",
              correct: true,
              explanation: "An input like x' OR Email__c != 'x returns every order. Use bind variables.",
            },
            {
              label: "without sharing ignores the guest user's sharing restrictions entirely.",
              correct: true,
              explanation: "Guest access is meant to be locked down by guest sharing rules; without sharing throws that away.",
            },
            {
              label: "It doesn't enforce object or field permissions, so fields hidden from guests are returned.",
              correct: true,
              explanation: "Dynamic SOQL in system mode skips CRUD and FLS. WITH USER_MODE or AccessLevel.USER_MODE enforces them.",
            },
            {
              label: "Anyone who knows or guesses a customer's email can read that customer's orders and address.",
              correct: true,
              explanation: "An email isn't a secret. Lookups need a proof of ownership such as an order number plus a token.",
            },
            {
              label: "cacheable=true lets callers run DML through the method.",
              explanation: "Cacheable methods can't perform DML at all; caching isn't the hole here.",
            },
            {
              label: "Guest users can call every @AuraEnabled method in the org, whatever their profile allows.",
              explanation: "Guests can only call methods in Apex classes their profile grants. This class was granted, which is why it's exposed.",
            },
          ],
        },
        {
          id: "bam-2-fix",
          kind: "single",
          points: 10,
          prompt: "Which fix closes all of these holes?",
          options: [
            {
              label: "with sharing, a bind variable query run in user mode, and an order number plus a one-time token instead of email alone.",
              correct: true,
              explanation: "Sharing, CRUD/FLS and injection are fixed in code, and the token turns a guessable lookup into proof of ownership.",
            },
            {
              label: "Escape the email with String.escapeSingleQuotes before concatenating it, and keep the class and query otherwise unchanged.",
              explanation: "That fixes the injection only. Sharing, field permissions and email-only lookup stay open.",
            },
            {
              label: "Add a CAPTCHA to the page so bots can't call the method.",
              explanation: "The Apex endpoint can be called without the page, and a person can still read anyone's orders.",
            },
            {
              label: "Mark the method cacheable=false so results are never cached publicly.",
              explanation: "Caching isn't the vulnerability.",
            },
          ],
        },
        {
          id: "bam-2-decision",
          kind: "single",
          points: 15,
          prompt: "It is 01:30. What do you do about the guest page?",
          options: [
            {
              label: "Take the page offline, ship the fix, size the exposure from guest access logs, and start the privacy notification assessment with legal.",
              score: 15,
              next: "bam-3a",
              consequence:
                "The page is down within ten minutes. Logs show the method was called with injection strings twice in the last month. Legal starts the notification clock with facts, not guesses.",
              explanation: "Contain, fix, measure, and bring in legal: personal data exposure carries notification duties in many jurisdictions.",
            },
            {
              label: "Patch it quietly in the morning release and say nothing, since no customer has complained.",
              score: 0,
              fatal: true,
              next: "bam-3b",
              consequence:
                "A security researcher publishes the hole at 09:00, with screenshots of customer addresses. The press asks why GlobalMart knew and stayed silent.",
              explanation: "Concealing a known exposure of personal data can breach notification duties and destroys trust. A critical call.",
            },
            {
              label: "Shut down the whole Experience Cloud site, including help articles and returns, for a week while the security team reviews every page.",
              score: 5,
              next: "bam-3b",
              consequence: "The leak stops, but returns and help traffic flood the call centre. The CEO asks why you took down everything for one page.",
              explanation: "It contains the leak, but at a cost far beyond the risk. Proportion matters in a war room.",
            },
            {
              label: "Leave the page up and add rate limiting, then fix the code next sprint.",
              score: 0,
              next: "bam-3b",
              consequence: "A slow, patient script keeps harvesting addresses under the rate limit for nine more days.",
              explanation: "Rate limiting slows a leak; it doesn't stop it.",
            },
          ],
        },
      ],
      lesson: "Guest-facing Apex is the internet calling your database. Sharing, user mode, bind variables and real proof of ownership, every time.",
    },
    {
      id: "bam-3a",
      title: "02:40 · Hardening",
      minutes: 7,
      briefing: `Both holes are contained. The CISO wants the controls that would have stopped or caught tonight sooner, in place this week, and a policy for the next vendor who asks for API access.`,
      items: [
        {
          id: "bam-3a-controls",
          kind: "multi",
          points: 15,
          prompt: "Select every control that would genuinely have stopped or caught tonight's token abuse sooner.",
          options: [
            {
              label: "Make the app admin-approved users only, set its IP Relaxation to enforce IP restrictions, and limit the integration profile's Login IP Ranges to the vendor's addresses.",
              correct: true,
              explanation: "With IP restrictions enforced for the app and the profile limited to the vendor's two addresses, a token used from Tor is refused.",
            },
            {
              label: "Remove API Enabled from profiles and grant it only to integration users through a permission set.",
              correct: true,
              explanation: "Narrow API access shrinks what a stolen token or account can reach.",
            },
            {
              label: "A Transaction Security Policy that blocks or alerts on large Bulk API exports.",
              correct: true,
              explanation: "Real-Time Event Monitoring policies can act on events like BulkApiResultEvent as they happen.",
            },
            {
              label: "Shield Platform Encryption on Case Description.",
              explanation: "Encryption at rest protects stored data; an authorised token still reads decrypted values.",
            },
            {
              label: "A Health Check score of 100%.",
              explanation: "Health Check covers baseline settings, not third-party token misuse.",
            },
          ],
        },
        {
          id: "bam-3a-vendor",
          kind: "single",
          points: 10,
          prompt: "What is GlobalMart's new rule for vendor API access?",
          options: [
            {
              label: "An External Client App on a modern OAuth flow, a least-privilege user, narrow scopes (never full) and IP restrictions.",
              correct: true,
              explanation: "Each limit cuts what a stolen token can do. External Client Apps are Salesforce's path for new integrations since connected app creation was restricted in Spring '26.",
            },
            {
              label: "Vendors get a shared admin account, rotated every 90 days.",
              explanation: "Shared admin access means any vendor breach is a full breach of GlobalMart.",
            },
            {
              label: "Any vendor may connect if their tool is on AppExchange.",
              explanation: "AppExchange listing is no substitute for scoping and restricting access.",
            },
            {
              label: "Vendors use the username-password flow with a security token, because a password is easy to rotate and revoke if it leaks.",
              explanation: "It's a legacy flow that External Client Apps don't support, and a leaked password plus token is a full account takeover.",
            },
          ],
        },
      ],
      next: "bam-4",
      lesson: "Assume every third-party token will leak one day, and decide in advance how little it should be able to do.",
    },
    {
      id: "bam-3b",
      title: "09:00 · It's in the press",
      minutes: 7,
      briefing: `The guest page hole is public and journalists are asking questions. The token theft is still being scoped. The board wants a briefing at 11:00.`,
      items: [
        {
          id: "bam-3b-now",
          kind: "single",
          points: 10,
          prompt: "What must happen before 11:00?",
          options: [
            {
              label: "Contain the page, measure the exposure from logs, and have legal decide on notifications using the facts.",
              correct: true,
              explanation: "The board needs facts about scope and a lawful notification plan, not spin.",
            },
            {
              label: "Deny the report until the investigation ends.",
              explanation: "Denying a published, verifiable hole compounds the damage.",
            },
            {
              label: "Purge the guest site's access logs and debug logs, so the scale of the exposure can't be proven in public.",
              explanation: "Destroying evidence is unlawful and makes every outcome worse.",
            },
            {
              label: "Blame the researcher and ask them to take the post down.",
              explanation: "The hole is GlobalMart's; attacking the reporter doesn't close it.",
            },
          ],
        },
        {
          id: "bam-3b-controls",
          kind: "multi",
          points: 15,
          prompt: "Select every control that would have stopped or caught the token abuse sooner.",
          options: [
            {
              label: "The app's IP Relaxation set to enforce IP restrictions, with the integration profile's Login IP Ranges limited to the vendor's addresses.",
              correct: true,
              explanation: "Tokens used from Tor would have been refused.",
            },
            {
              label: "API Enabled granted only through a permission set to integration users.",
              correct: true,
              explanation: "Least privilege limits the blast radius.",
            },
            {
              label: "A Transaction Security Policy on Bulk API export events.",
              correct: true,
              explanation: "It acts as the export happens.",
            },
            {
              label: "Encrypting Case Description with Shield Platform Encryption.",
              explanation: "Authorised reads return decrypted data.",
            },
            {
              label: "Adding the vendor's IPs to Network Access trusted ranges.",
              explanation: "Trusted ranges skip verification; they block nothing.",
            },
          ],
        },
      ],
      next: "bam-4",
      lesson: "A breach you hide becomes two breaches: the data, and the trust.",
    },
    {
      id: "bam-4",
      title: "Day 3 · The post-mortem",
      minutes: 6,
      briefing: `In the post-mortem two misunderstandings come up again and again. You need to settle both with a precise answer.`,
      items: [
        {
          id: "bam-4-encryption",
          kind: "single",
          points: 10,
          prompt: "A director says, \"We should have encrypted everything with Shield, then the stolen token would have got nothing.\" What's accurate?",
          options: [
            {
              label: "It protects data at rest; any user or token with access to the field still reads decrypted values.",
              correct: true,
              explanation: "Encryption at rest defends against stolen storage, not against an authorised session reading data.",
            },
            {
              label: "Right: with Shield enabled, API reads return only ciphertext to any client that doesn't hold the tenant secret.",
              explanation: "Users and tokens with access see plaintext through the API; that's by design.",
            },
            {
              label: "Shield encrypts data in transit only, so it couldn't help with an export.",
              explanation: "Salesforce encrypts transit with TLS anyway; Shield Platform Encryption is about data at rest.",
            },
            {
              label: "Shield would have blocked the export because encrypted fields can't be queried in bulk.",
              explanation: "Encrypted fields can still be queried and exported by authorised users.",
            },
          ],
        },
        {
          id: "bam-4-ip",
          kind: "single",
          points: 10,
          prompt: "Which setting actually stops users of a profile from logging in from outside the office network?",
          options: [
            {
              label: "Login IP Ranges on the profile.",
              correct: true,
              explanation: "Login IP Ranges refuse logins from outside the listed ranges for that profile.",
            },
            {
              label: "Trusted IP ranges in Setup > Network Access.",
              explanation: "These only let logins from those ranges skip identity verification; logins from elsewhere are still allowed.",
            },
            {
              label: "The session timeout value in Session Settings.",
              explanation: "Timeouts limit session length, not where logins come from.",
            },
            {
              label: "Turning on Lightning Experience for the profile.",
              explanation: "The UI has nothing to do with network restrictions.",
            },
          ],
        },
      ],
      lesson: "Know exactly what each control does. In a breach, a control you misunderstand is worse than no control, because you trusted it.",
    },
  ],
};

export default trial;
