import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, operator } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  const { name, email } = operator();
  return (
    <LegalPage title="Contact us">
      <p>Salesforce Journey is run by {name}, India.</p>
      {email ? (
        <p>
          For billing, refunds, certificates or account help, email <a href={`mailto:${email}`}>{email}</a>. We reply within 2 working days.
        </p>
      ) : (
        <p>For help, post in the <Link href="/community">community</Link> and we&apos;ll get back to you.</p>
      )}
      <p>Include the email on your account, and for payments the Razorpay payment id from your receipt.</p>
    </LegalPage>
  );
}
