import type { Metadata } from "next";
import Link from "next/link";
import { getCatalog } from "@/lib/catalog";
import type { Difficulty } from "@/content/registry";

export const metadata: Metadata = { title: "Scenario Questions" };

const order: { difficulty: Difficulty; blurb: string }[] = [
  { difficulty: "Beginner", blurb: "You know what Salesforce is. Can you explain how it talks to other systems?" },
  { difficulty: "Intermediate", blurb: "You write Apex and LWC. Can you spot what breaks before production does?" },
  { difficulty: "Expert", blurb: "You design solutions. Can you defend your choices to a CFO and a security auditor?" },
];

export default async function ListPage() {
  const { scenarioSets } = await getCatalog();
  return (
    <div className="space-y-10">
      <header className="space-y-2">
        <h1 className="text-4xl font-semibold text-ink-900">Scenario Questions</h1>
        <p className="text-ink-500 dark:text-zinc-400">
          Real project situations at GlobalMart, as interview and on-the-job questions. Pick an answer to see why each option is right or wrong.
        </p>
      </header>
      <Link
        href="/labs"
        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-br from-ink-900 via-ink-900 to-violet-900 p-6 text-white transition hover:-translate-y-0.5 hover:shadow-lg"
      >
        <span className="max-w-xl">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">New: Scenario Labs</span>
          <span className="mt-1 block text-xl font-semibold">Spot the AI build flaw. Find the missing agent guardrail.</span>
          <span className="mt-1 block text-sm text-ink-200">Diagnose first, then the explanation, safer design and trade-offs unlock.</span>
        </span>
        <span className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-ink-900">Open the labs →</span>
      </Link>
      {order.map(({ difficulty, blurb }) => {
        const sets = scenarioSets.filter((s) => s.difficulty === difficulty);
        if (sets.length === 0) return null;
        return (
          <section key={difficulty} className="space-y-3">
            <h2 className="text-xl font-semibold">{difficulty}</h2>
            <p className="text-sm text-ink-500 dark:text-zinc-400">{blurb}</p>
            <ul className="grid gap-3 sm:grid-cols-2">
              {sets.map((item) => (
                <li key={item.slug}>
                  <Link href={`/scenarios/${item.slug}`} className="block rounded-lg border border-ink-100 p-4 hover:border-brand-500 hover:shadow-md hover:-translate-y-0.5 transition bg-white dark:border-zinc-800">
                    <p className="font-medium">{item.title}</p>
                    <p className="mt-1 text-sm text-ink-500 dark:text-zinc-400">{item.summary}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
