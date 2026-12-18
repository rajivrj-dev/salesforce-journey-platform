import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { levels } from "@/content/registry";
import { certificatePrice, FREE_LEVEL_MAX, inr } from "@/lib/billing-rules";
import { examLevels } from "@/lib/exam-rules";
import { ProPanel } from "./pro-panel";
import { LogoLoader } from "@/components/logo-loader";

export const metadata: Metadata = {
  title: "Pro membership",
  description: "Unlock every level from Platform Developer to Architect, proctored exams, Scenario Labs and Production War Rooms.",
};

const free = ["Levels 0 and 1: Fundamentals and Admin, with their exams", "Daily challenge, streaks and weekly leagues", "Community Q&A, challenges and the talent board", "Error library, incidents and Salesforce updates"];
const pro = ["Levels 2 to 7: Developer, Integration, Architect, War Rooms, Domains, Mock Project", "Proctored level exams for every Pro level", "Scenario Labs for levels 2 to 7 and all Production War Rooms", "Everything in Free"];

/** Pricing and upgrade. Public, so anyone can see what Pro costs before signing up. */
export default function ProPage() {
  const certLevels = levels.filter((l) => examLevels().includes(l.slug));
  return (
    <div className="space-y-12">
      <header className="relative overflow-hidden rounded-3xl bg-ink-900 p-8 text-white sm:p-12">
        <div aria-hidden className="absolute -right-16 -top-16 h-72 w-72 rounded-full bg-gold-400/25 blur-3xl" />
        <div aria-hidden className="absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-brand-500/30 blur-3xl" />
        <p className="relative text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">Pro membership</p>
        <h1 className="relative mt-2 max-w-2xl font-display text-4xl font-semibold sm:text-5xl">From Admin to Architect, without limits</h1>
        <p className="relative mt-4 max-w-2xl text-ink-200">
          Levels 0 and {FREE_LEVEL_MAX} stay free for everyone. Pro unlocks the rest of the journey: developer and integration levels, architect thinking, production war rooms and
          proctored exams that prove what you know.
        </p>
      </header>

      <Suspense fallback={<LogoLoader size="section" className="min-h-72" />}>
        <ProPanel />
      </Suspense>

      <section aria-labelledby="compare" className="grid gap-4 md:grid-cols-2">
        <h2 id="compare" className="sr-only">
          Free and Pro compared
        </h2>
        <div className="rounded-2xl border border-ink-100 bg-white p-6">
          <p className="text-sm font-semibold uppercase tracking-wider text-ink-500">Free</p>
          <ul className="mt-4 space-y-3 text-ink-700">
            {free.map((f) => (
              <li key={f} className="flex gap-3">
                <span aria-hidden className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-ink-200" />
                {f}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border-2 border-brand-500 bg-gradient-to-br from-brand-50 to-white p-6">
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-700">Pro</p>
          <ul className="mt-4 space-y-3 text-ink-700">
            {pro.map((f) => (
              <li key={f} className="flex gap-3">
                <span aria-hidden className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-gold-400" />
                {f}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="certs" className="rounded-3xl border border-ink-100 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="certs" className="font-display text-2xl font-semibold text-ink-900">Verified certificates</h2>
            <p className="mt-2 max-w-2xl text-ink-500">
              Pass a level exam under proctoring and you can buy a certificate with your name, score and a public verification link that employers can check. Add it to LinkedIn in one
              click. Sold separately from Pro.
            </p>
          </div>
          <Link href="/certificates" className="rounded-full border border-ink-200 px-4 py-2 text-sm font-semibold text-ink-900 hover:border-brand-500 hover:text-brand-700">
            Your certificates →
          </Link>
        </div>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {certLevels.map((l) => (
            <li key={l.slug} className="rounded-xl bg-ink-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">Level {l.number}</p>
              <p className="mt-1 font-medium text-ink-900">{l.title}</p>
              <p className="mt-2 font-display text-xl font-semibold text-ink-900">{inr(certificatePrice(l.number))}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="faq" className="space-y-4">
        <h2 id="faq" className="font-display text-2xl font-semibold text-ink-900">Questions</h2>
        <dl className="grid gap-4 md:grid-cols-2">
          {[
            ["How do I pay?", "Through Razorpay: UPI, cards, net banking and wallets. Pro renews automatically on the same method until you cancel."],
            ["Can I cancel?", "Yes, any time from this page. You keep Pro until the end of the period you paid for, and it won't renew."],
            ["What happens to my progress if Pro ends?", "Nothing is deleted. Your XP, badges and exam passes stay. Pro pages lock again until you renew."],
            ["Refunds?", "See the refund policy linked below. Certificates are issued instantly, so they can't be refunded once issued."],
          ].map(([q, a]) => (
            <div key={q} className="rounded-2xl border border-ink-100 bg-white p-5">
              <dt className="font-semibold text-ink-900">{q}</dt>
              <dd className="mt-2 text-sm text-ink-500">{a}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-ink-500">
          <Link href="/terms" className="hover:text-brand-700">Terms</Link> · <Link href="/refunds" className="hover:text-brand-700">Refunds and cancellations</Link> ·{" "}
          <Link href="/privacy" className="hover:text-brand-700">Privacy</Link> · <Link href="/contact" className="hover:text-brand-700">Contact</Link>
        </p>
      </section>
    </div>
  );
}
