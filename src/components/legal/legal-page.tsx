import Link from "next/link";
import type { ReactNode } from "react";

/** Who runs the site and how to reach them, from env vars so they can change without a code edit. */
export const operator = () => ({
  name: process.env.SITE_OPERATOR_NAME || "the Salesforce Journey team",
  email: process.env.SUPPORT_EMAIL || null,
});

export const UPDATED = "17 December 2026";

/** Shared layout for the policy pages payment providers ask for. */
export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-600">Policies</p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-ink-900">{title}</h1>
        <p className="mt-2 text-sm text-ink-500">Last updated {UPDATED}</p>
      </header>
      <div className="prose prose-slate max-w-none prose-headings:text-ink-900 prose-a:text-brand-700">{children}</div>
      <p className="border-t border-ink-100 pt-4 text-sm text-ink-500">
        <Link href="/terms" className="hover:text-brand-700">Terms</Link> · <Link href="/refunds" className="hover:text-brand-700">Refunds and cancellations</Link> ·{" "}
        <Link href="/privacy" className="hover:text-brand-700">Privacy</Link> · <Link href="/contact" className="hover:text-brand-700">Contact</Link> ·{" "}
        <Link href="/pro" className="hover:text-brand-700">Pricing</Link>
      </p>
    </article>
  );
}

export function ContactLine() {
  const { email } = operator();
  return email ? (
    <>
      email <a href={`mailto:${email}`}>{email}</a>
    </>
  ) : (
    <>
      use the <Link href="/contact">contact page</Link>
    </>
  );
}
