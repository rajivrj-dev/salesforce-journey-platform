import { Suspense } from "react";
import { connection } from "next/server";
import { deepDives, levels, modules, warRooms, decisions, scenarioSets } from "@/content/registry";
import { listErrors } from "@/lib/library";
import { BadgeMedallion } from "@/components/badge-medallion";
import { FadeIn } from "@/components/fade-in";
import { Spinner } from "@/components/spinner";
import { levelBadges, ranks } from "@/lib/gamification";
import { examRules } from "@/lib/exam-rules";
import { examPoolSize } from "@/lib/exam-bank";
import LoginForm from "./login/login-form";

const locked = [
  { title: "Career path courses", body: "Eight levels from Trainee to Principal Architect, each topic with a deep dive on why and when." },
  { title: "Timed level exams", body: "Randomized questions, graded on the server. Pass to earn the level badge and your promotion." },
  { title: "Production war rooms", body: "A Sev-1 lands. Read the logs, find the root cause, pick the fix before the business notices." },
  { title: "Error encyclopedia", body: "The errors that page people at 2 AM, what they really mean and how to fix them for good." },
  { title: "Architect decisions", body: "Flow or Apex? Platform Events or CDC? Make the call, then compare it with an architect's." },
  { title: "Salesforce updates", body: "What changed in the latest releases, and what it means for the org you run." },
];

const teaser = {
  scenario:
    "Black Friday, 09:02. GlobalMart's order trigger starts failing with \"Too many SOQL queries: 101\" on bulk loads from the ERP. Single orders from the website still save fine.",
  prompt: "What is the most likely root cause?",
  choices: [
    "A SOQL query sits inside a loop over Trigger.new",
    "The integration user is missing the View All Data permission",
    "The ERP sends records faster than the API rate limit allows",
    "A validation rule on Order fires once per inserted record",
  ],
};

function Lock({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

const statLabels = ["modules", "deep dives", "exam questions", "real incidents and challenges"];

/** The numbers strip. Its cells keep the same size while loading, so nothing moves when they arrive. */
function StatsStrip({ values }: { values?: number[] }) {
  return (
    <section className="grid grid-cols-2 gap-4 rounded-3xl border border-ink-100 bg-white p-6 shadow-sm sm:grid-cols-4">
      {statLabels.map((label, i) => (
        <div key={label} className="text-center">
          <p className="grid h-10 place-items-center font-display text-4xl font-semibold text-brand-700">
            {values ? values[i] : <Spinner className="text-2xl text-brand-500" />}
          </p>
          <p className="mt-1 text-sm text-ink-500">{label}</p>
        </div>
      ))}
    </section>
  );
}

/**
 * The counts need the database, which can take a second or two on a cold start. They stream in
 * on their own, so the hero and the sign-up form never wait for them (the hero is the page's LCP).
 */
async function LandingStats() {
  await connection(); // live counts, read per request
  const errors = await listErrors();
  // A database problem must never break the sign-up page: fall back to "many" exam questions.
  const sizes = await Promise.all(Object.keys(examRules).map(examPoolSize)).catch(() => null);
  const examQuestions = sizes ? sizes.reduce((n, s) => n + s, 0) : 70;
  return (
    <StatsStrip
      values={[modules.length, deepDives.length, examQuestions, errors.length + warRooms.length + decisions.length + scenarioSets.length]}
    />
  );
}

/** What signed-out visitors see: just enough to make them curious, plus the sign-up form. */
export function Landing() {
  return (
    <div className="space-y-20">
      {/* Hero + sign-in */}
      <section className="grid items-start gap-10 lg:grid-cols-[1.15fr_1fr]">
        <FadeIn>
          <p className="inline-flex items-center gap-2 rounded-full border border-brand-100 bg-white px-3 py-1 text-xs font-semibold text-brand-700 shadow-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-gold-500" /> Members only. Free to join.
          </p>
          <h1 className="mt-5 text-4xl font-semibold leading-[1.1] text-ink-900 sm:text-5xl">
            Think you know Salesforce?
            <br />
            <span className="text-shine">Prove it.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-ink-500">
            Join GlobalMart&apos;s Salesforce team as a Trainee. Learn through real projects and real production incidents, then pass a timed
            exam at every level to earn your promotion. Seven promotions stand between you and Principal Architect.
          </p>
          <ul className="mt-6 grid max-w-xl gap-2 text-sm text-ink-700 sm:grid-cols-2">
            {["Timed exams graded on the server", "Questions drawn at random each attempt", "Badges you can't get without passing", "A global leaderboard"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-50 text-emerald-600">✓</span>
                {t}
              </li>
            ))}
          </ul>
        </FadeIn>
        <FadeIn delay={0.1}>
          <div id="join" className="rounded-3xl border border-ink-100 bg-white p-6 shadow-xl shadow-brand-600/5 sm:p-8">
            <h2 className="text-xl font-semibold text-ink-900">Create your free account</h2>
            <p className="mt-1 text-sm text-ink-500">Everything on the site unlocks the moment you sign in.</p>
            <div className="mt-6">
              <Suspense>
                <LoginForm initialMode="up" />
              </Suspense>
            </div>
          </div>
        </FadeIn>
      </section>

      {/* Stats */}
      <FadeIn>
        <Suspense fallback={<StatsStrip />}>
          <LandingStats />
        </Suspense>
      </FadeIn>

      {/* Sample question */}
      <section className="grid items-center gap-10 lg:grid-cols-[1fr_1.2fr]">
        <FadeIn>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-600">A taste of the exams</p>
          <h2 className="mt-2 text-3xl font-semibold text-ink-900">No trivia. Real situations.</h2>
          <p className="mt-4 text-ink-500">
            Every question puts you in a real situation: a failing deployment, a user who can&apos;t see a record, a trigger that breaks on
            bulk loads. Wrong answers look right on purpose. You only see the explanations after you submit.
          </p>
        </FadeIn>
        <FadeIn delay={0.1}>
          <div className="relative rounded-2xl border border-ink-100 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">Level 2 · Apex · Production support</p>
            <p className="mt-3 text-ink-700">{teaser.scenario}</p>
            <p className="mt-3 font-semibold text-ink-900">{teaser.prompt}</p>
            <ul className="mt-4 space-y-2">
              {teaser.choices.map((c, i) => (
                <li key={c} className="flex items-start gap-3 rounded-xl border border-ink-100 px-4 py-3 text-sm text-ink-700">
                  <span className="font-mono text-xs text-ink-500">{String.fromCharCode(65 + i)}</span>
                  {c}
                </li>
              ))}
            </ul>
            <a href="#join" className="mt-5 inline-flex items-center gap-2 rounded-full bg-ink-900 px-5 py-2.5 text-sm font-semibold text-white">
              <Lock /> Sign in to answer and see why
            </a>
          </div>
        </FadeIn>
      </section>

      {/* Locked sections */}
      <section>
        <FadeIn>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-600">Inside</p>
          <h2 className="mt-2 text-3xl font-semibold text-ink-900">Unlocked when you sign in</h2>
        </FadeIn>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {locked.map((f, i) => (
            <FadeIn key={f.title} delay={i * 0.05}>
              <a href="#join" className="group flex h-full flex-col rounded-2xl border border-ink-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-brand-200">
                <span className="flex items-center justify-between">
                  <span className="font-display text-lg font-semibold text-ink-900">{f.title}</span>
                  <span className="text-ink-500 group-hover:text-brand-600">
                    <Lock />
                  </span>
                </span>
                <span className="mt-2 text-sm leading-6 text-ink-500">{f.body}</span>
              </a>
            </FadeIn>
          ))}
        </div>
      </section>

      {/* Levels, badges and ranks */}
      <section className="grid gap-10 lg:grid-cols-2">
        <FadeIn>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-gold-600">Eight levels, eight badges</p>
          <h2 className="mt-2 text-3xl font-semibold text-ink-900">Each badge has to be earned twice</h2>
          <p className="mt-4 text-ink-500">Finish every module in a level, then pass its exam. Only then does the badge, and the promotion, unlock.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {levelBadges.map((b) => (
              <BadgeMedallion key={b.id} label={`Level ${b.level}: ${b.name}`} glyph={b.icon} tone={b.tone} earned={false} size={52} />
            ))}
          </div>
        </FadeIn>
        <FadeIn delay={0.1}>
          <ol className="space-y-2">
            {ranks.map((r, i) => (
              <li key={r.name} className="flex items-center gap-3 rounded-xl border border-ink-100 bg-white px-4 py-2.5">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-ink-50 font-mono text-xs text-ink-500">{i + 1}</span>
                <span className="flex-1 font-medium text-ink-900">{r.name}</span>
                <span className="text-xs text-ink-500">{i === 0 ? "Where you start" : `Pass the Level ${levels[i - 1].number} exam`}</span>
              </li>
            ))}
          </ol>
        </FadeIn>
      </section>

      {/* Final CTA */}
      <FadeIn>
        <section className="rounded-3xl bg-ink-900 px-8 py-12 text-center text-white">
          <h2 className="text-3xl font-semibold">Your first exam is waiting</h2>
          <p className="mx-auto mt-3 max-w-xl text-ink-200">It takes 30 seconds to join. The leaderboard is already running.</p>
          <a href="#join" className="mt-6 inline-block rounded-full bg-gold-400 px-6 py-3 text-sm font-semibold text-ink-900 transition hover:-translate-y-0.5 hover:bg-gold-500">
            Create your account
          </a>
        </section>
      </FadeIn>
    </div>
  );
}
