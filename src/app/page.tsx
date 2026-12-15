import Link from "next/link";
import { levels } from "@/content/registry";

const pillars = [
  { title: "Real production bugs", body: "Every module includes the bugs that actually break orgs, and how to debug them." },
  { title: "Architect thinking", body: "Learn to ask whether something should be built, not just how." },
  { title: "War rooms", body: "Diagnose incidents from screenshots, logs and metadata, like a support team does." },
];

export default function Home() {
  return (
    <div className="space-y-16">
      <section className="space-y-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-400">
          Beginner to Architect
        </p>
        <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
          Learn Salesforce the way real teams actually work.
        </h1>
        <p className="max-w-2xl text-lg text-zinc-600 dark:text-zinc-400">
          Most courses teach features. This one teaches decision-making, debugging, architecture and the production
          incidents that turn developers into architects.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/path/fundamentals/crm-basics" className="rounded-md bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800">
            Start Level 0
          </Link>
          <Link href="/errors" className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900">
            Browse errors
          </Link>
          <Link href="/scenarios" className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900">
            Try scenario questions
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {pillars.map((p) => (
          <div key={p.title} className="rounded-lg border border-zinc-200 p-5 dark:border-zinc-800">
            <h2 className="font-semibold">{p.title}</h2>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{p.body}</p>
          </div>
        ))}
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">The journey</h2>
        <ol className="relative space-y-3 border-l-2 border-zinc-200 pl-6 dark:border-zinc-800">
          {levels.map((l) => (
            <li key={l.slug} className="relative">
              <span
                className={`absolute -left-[33px] top-1.5 h-4 w-4 rounded-full border-2 ${
                  l.status === "available" ? "border-sky-700 bg-sky-700" : "border-zinc-300 bg-background dark:border-zinc-700"
                }`}
              />
              <div className="flex flex-wrap items-baseline gap-x-3">
                <span className="font-mono text-xs text-zinc-500">Level {l.number}</span>
                <span className="font-medium">{l.title}</span>
                {l.status === "coming-soon" && (
                  <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">Coming soon</span>
                )}
              </div>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">{l.summary}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
