import Link from "next/link";
import { levels } from "@/content/registry";
import { getCatalog } from "@/lib/catalog";
import { listErrors } from "@/lib/library";
import { FadeIn } from "@/components/fade-in";
import { HeroIllustration } from "@/components/hero-illustration";
import { CountUp } from "@/components/count-up";
import { Flow } from "@/components/flow";
import { CareerLadder } from "@/components/career-ladder";
import { ContinueCard } from "@/components/continue-card";
import { TodayStrip } from "@/components/engagement/today-strip";

const features = [
  {
    href: "/war-rooms",
    title: "Production War Rooms",
    body: "A Sev-1 lands. Read the logs, find the root cause, choose the fix. Exactly what support and architects do.",
    icon: "M12 3 2 21h20L12 3Zm0 6v5m0 3v.5",
    tone: "bg-red-50 text-red-600",
  },
  {
    href: "/labs",
    title: "Scenario Labs",
    body: "AI-generated code that breaks at scale, agents that overstep. Make your diagnosis, then the architect's reasoning unlocks.",
    icon: "M10 3v6L4 19a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-10V3M8 3h8",
    tone: "bg-amber-50 text-amber-600",
  },
  {
    href: "/exams",
    title: "Level exams",
    body: "Timed, randomized and graded on the server. Pass each level's exam to earn its badge and your next promotion.",
    icon: "M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9",
    tone: "bg-violet-50 text-violet-600",
  },
  {
    href: "/errors",
    title: "Error Encyclopedia",
    body: "Every famous Salesforce error explained: what it means, why it happens and how to fix it for good.",
    icon: "M4 5h16v14H4zM8 9h8M8 13h5",
    tone: "bg-brand-50 text-brand-600",
  },
  {
    href: "/decisions",
    title: "Architect Decisions",
    body: "Flow or Apex? Platform Events or CDC? Weigh the trade-offs and compare your call with an architect's.",
    icon: "M12 3v6m0 0-5 5m5-5 5 5M5 14v7m14-7v7",
    tone: "bg-gold-100 text-gold-600",
  },
  {
    href: "/community",
    title: "Community",
    body: "Ask when you're stuck, answer when you know, and take on challenges set by architects for community points.",
    icon: "M17 20h5v-2a4 4 0 0 0-5-3.9M9 20H2v-2a4 4 0 0 1 7-2.6M15 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
    tone: "bg-emerald-50 text-emerald-600",
  },
];

/** Home for signed-in learners (and everyone when sign-in is switched off). */
export async function MemberHome() {
  const errors = await listErrors();
  const { modules, deepDives, warRooms, decisions, scenarioSets, labs } = await getCatalog();
  const stats = [
    { n: modules.length, label: "modules" },
    { n: deepDives.length, label: "deep dives" },
    { n: errors.length, label: "real errors explained" },
    { n: warRooms.length + decisions.length + scenarioSets.length + labs.length, label: "war rooms and challenges" },
  ];
  return (
    <div className="space-y-24">
      <div className="space-y-4">
        <FadeIn>
          <ContinueCard />
        </FadeIn>
        <TodayStrip />
      </div>

      {/* Hero */}
      <section className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
        <FadeIn>
          <p className="inline-flex items-center gap-2 rounded-full border border-brand-100 bg-white px-3 py-1 text-xs font-semibold text-brand-700 shadow-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-gold-500" /> A career path, not a course list
          </p>
          <h1 className="mt-5 text-4xl font-semibold leading-[1.1] text-ink-900 sm:text-5xl lg:text-6xl">
            Start as a Trainee.
            <br />
            <span className="text-shine">Finish as an Architect.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-ink-500">
            Learn Salesforce the way consultants, developers and architects really work: real projects, real production bugs and real
            design decisions. Every lesson earns XP and moves you up the ladder.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/path/fundamentals/crm-basics" className="rounded-full bg-brand-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-600/25 transition hover:-translate-y-0.5 hover:bg-brand-700">
              Start Level 0, free
            </Link>
            <Link href="/journey" className="rounded-full border border-ink-200 bg-white px-6 py-3 text-sm font-semibold text-ink-900 transition hover:-translate-y-0.5 hover:border-brand-500">
              See your journey map
            </Link>
          </div>
        </FadeIn>
        <FadeIn delay={0.15}>
          <HeroIllustration />
        </FadeIn>
      </section>

      {/* Stats */}
      <FadeIn>
        <section className="grid grid-cols-2 gap-4 rounded-3xl border border-ink-100 bg-white p-6 shadow-sm sm:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="text-center">
              <p className="font-display text-4xl font-semibold text-brand-700">
                <CountUp to={s.n} />
              </p>
              <p className="mt-1 text-sm text-ink-500">{s.label}</p>
            </div>
          ))}
        </section>
      </FadeIn>

      {/* Method */}
      <section>
        <FadeIn>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-600">How every module works</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-semibold text-ink-900">The same loop real teams go through, on every topic</h2>
        </FadeIn>
        <Flow steps={["Learn the concept", "Deep dive: why and when", "Hands-on lab", "Debug a real bug", "Make the architect call"]} />
      </section>

      {/* Features */}
      <section className="grid gap-5 sm:grid-cols-2">
        {features.map((f, i) => (
          <FadeIn key={f.title} delay={i * 0.08}>
            <Link href={f.href} className="group flex h-full gap-4 rounded-2xl border border-ink-100 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-brand-200 hover:shadow-lg">
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl transition duration-300 group-hover:-rotate-6 group-hover:scale-110 ${f.tone}`}>
                <svg viewBox="0 0 24 24" className="icon-draw h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d={f.icon} pathLength={1} />
                </svg>
              </span>
              <span>
                <span className="block font-display text-xl font-semibold text-ink-900">{f.title}</span>
                <span className="mt-1 block text-sm leading-6 text-ink-500">{f.body}</span>
                <span className="mt-3 inline-block text-sm font-semibold text-brand-700 transition group-hover:translate-x-1">Explore →</span>
              </span>
            </Link>
          </FadeIn>
        ))}
      </section>

      {/* Career ladder */}
      <section className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">
        <FadeIn>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-gold-600">Your career at GlobalMart</p>
          <h2 className="mt-2 text-3xl font-semibold text-ink-900">Eight promotions between you and Principal Architect</h2>
          <p className="mt-4 text-ink-500">
            You join GlobalMart, a fictional retailer, as a Trainee. Every module, deep dive, war room and decision earns XP. Reach
            Solution Architect and you have done what architects do: designed, debugged and defended real solutions.
          </p>
          <ul className="mt-6 space-y-2 text-sm text-ink-700">
            {levels.slice(0, 4).map((l) => (
              <li key={l.slug} className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${l.status === "available" ? "bg-emerald-500" : "bg-ink-200"}`} />
                Level {l.number}: {l.title}
                {l.status !== "available" && <span className="text-xs text-ink-500">(coming soon)</span>}
              </li>
            ))}
          </ul>
          <Link href="/journey" className="mt-6 inline-block rounded-full bg-ink-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5">
            Open the journey map
          </Link>
        </FadeIn>
        <CareerLadder />
      </section>

      {/* CTA */}
      <FadeIn>
        <section className="relative overflow-hidden rounded-3xl bg-ink-900 px-8 py-12 text-center text-white">
          <svg aria-hidden viewBox="0 0 400 200" className="absolute inset-0 h-full w-full opacity-20">
            <path d="M0 160 C 100 120, 150 180, 250 100 S 380 40, 400 30" fill="none" stroke="#f2b544" strokeWidth="2" strokeDasharray="5 7" />
          </svg>
          <h2 className="relative text-3xl font-semibold">Your first promotion is one module away</h2>
          <p className="relative mx-auto mt-3 max-w-xl text-ink-200">Complete CRM Basics and the Admin modules to earn Junior Admin. It is free, and it starts now.</p>
          <Link href="/path/fundamentals/crm-basics" className="relative mt-6 inline-block rounded-full bg-gold-400 px-6 py-3 text-sm font-semibold text-ink-900 transition hover:-translate-y-0.5 hover:bg-gold-500">
            Start CRM Basics
          </Link>
        </section>
      </FadeIn>
    </div>
  );
}
