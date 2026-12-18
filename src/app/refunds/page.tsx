import type { Metadata } from "next";
import Link from "next/link";
import { ContactLine, LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Refunds and cancellations" };

export default function RefundsPage() {
  return (
    <LegalPage title="Refunds and cancellations">
      <h2>Cancelling Pro</h2>
      <p>
        Cancel any time from the <Link href="/pro">Pro page</Link>. Your plan won&apos;t renew, and you keep Pro until the end of the period you already paid for. No further charges are made after you
        cancel.
      </p>
      <h2>Refunds for Pro</h2>
      <p>
        If you&apos;re charged for Pro and change your mind, ask within 7 days of that charge and we&apos;ll refund it in full, once per member. After 7 days, payments for the current period aren&apos;t refunded,
        but you can cancel so the next one isn&apos;t taken. If you were charged twice or by mistake, we refund the extra charge whenever you tell us.
      </p>
      <h2>Certificates</h2>
      <p>Certificates are issued instantly after payment, so they can&apos;t be refunded once issued. If a payment went through but no certificate was issued, we&apos;ll issue it or refund you.</p>
      <h2>How refunds are paid</h2>
      <p>Refunds go back to the original payment method through Razorpay, usually within 5 to 7 working days of approval.</p>
      <h2>Ask for a refund</h2>
      <p>
        <ContactLine /> with the email on your account and the Razorpay payment id from your receipt.
      </p>
    </LegalPage>
  );
}
