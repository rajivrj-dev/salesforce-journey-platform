import type { Metadata } from "next";
import Link from "next/link";
import type { IncidentEntry } from "@/content/registry";
import { listIncidents } from "@/lib/library";

export const metadata: Metadata = { title: "Incident Library" };

function Card({ item }: { item: IncidentEntry }) {
  const real = item.kind === "Real public event";
  return (
    <li>
      <Link href={`/incidents/${item.slug}`} className="block h-full rounded-lg border border-ink-100 bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md dark:border-zinc-800">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={`rounded-full px-2 py-0.5 font-medium ${real ? "bg-red-50 text-red-800" : "bg-indigo-50 text-indigo-800"}`}>{real ? "Real event" : "Illustrative"}</span>
          <span className="text-ink-500">
            {item.org}
            {real ? ` · ${item.when}` : ""}
          </span>
          <span className="rounded-full bg-ink-50 px-2 py-0.5 text-ink-700">{item.category}</span>
        </div>
        <p className="mt-2 font-medium">{item.title}</p>
        <p className="mt-1 text-sm text-ink-500 dark:text-zinc-400">{item.summary}</p>
      </Link>
    </li>
  );
}

export default async function ListPage() {
  const incidents = await listIncidents();
  const real = incidents.filter((i) => i.kind === "Real public event").sort((a, b) => b.when.localeCompare(a.when));
  const illustrative = incidents.filter((i) => i.kind === "Illustrative");
  return (
    <div className="space-y-10">
      <header className="space-y-2">
        <h1 className="text-4xl font-semibold text-ink-900">Incident Library</h1>
        <p className="text-ink-500 dark:text-zinc-400">
          Production failures that happened around the world, written up as root cause, impact, debug path and lessons for Salesforce teams. Real events link to their public sources. Illustrative ones are realistic GlobalMart scenarios and are labelled as such.
        </p>
      </header>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Real public incidents</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {real.map((item) => (
            <Card key={item.slug} item={item} />
          ))}
        </ul>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Illustrative GlobalMart incidents</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {illustrative.map((item) => (
            <Card key={item.slug} item={item} />
          ))}
        </ul>
      </section>
    </div>
  );
}
