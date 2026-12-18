import type { Metadata } from "next";
import Link from "next/link";
import { ContactLine, LegalPage, operator } from "@/components/legal/legal-page";
import { PLANS, inr } from "@/lib/billing-rules";

export const metadata: Metadata = { title: "Terms of use" };

export default function TermsPage() {
  const { name } = operator();
  return (
    <LegalPage title="Terms of use">
      <p>
        Salesforce Journey is an online learning platform run by {name} in India. By creating an account or paying for Pro or a certificate, you agree to these terms.
      </p>
      <h2>Accounts</h2>
      <p>One account per person. Keep your password private. Exams must be taken by you alone, without outside help, AI tools or another device; results earned otherwise can be withdrawn.</p>
      <h2>Pro membership</h2>
      <p>
        Pro costs {inr(PLANS.monthly.rupees)} a month or {inr(PLANS.yearly.rupees)} a year, in Indian rupees, and renews automatically through Razorpay until you cancel. You can cancel at any time
        from the <Link href="/pro">Pro page</Link>; you keep Pro until the end of the period you paid for. We may change prices for future periods with notice before your next renewal.
      </p>
      <h2>Certificates</h2>
      <p>
        A certificate is sold only after you pass a level exam under proctoring. It is issued at once with a public verification link. If an exam result is later withdrawn after an
        integrity review, its certificate shows as revoked.
      </p>
      <h2>Content</h2>
      <p>
        Lessons, questions and labs are for learning. Don&apos;t copy, resell or publish them. Salesforce is a trademark of Salesforce, Inc. This platform is independent and not
        affiliated with or endorsed by Salesforce, and our certificates are not Salesforce certifications.
      </p>
      <h2>Community</h2>
      <p>Be respectful. Posts that are abusive, spam or share exam questions may be removed and accounts suspended.</p>
      <h2>Liability</h2>
      <p>We work to keep content accurate but can&apos;t guarantee it is free of errors or that it will lead to a job or certification. Our liability is limited to what you paid us in the last 12 months.</p>
      <h2>Contact</h2>
      <p>
        Questions about these terms: <ContactLine />.
      </p>
    </LegalPage>
  );
}
