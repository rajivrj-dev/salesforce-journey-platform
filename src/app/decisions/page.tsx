import type { Metadata } from "next";
import Link from "next/link";
import { getCatalog } from "@/lib/catalog";

export const metadata: Metadata = { title: "Design Decisions" };

export default async function ListPage() {
  const { decisions } = await getCatalog();
  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-semibold text-ink-900">Design Decisions</h1>
      <p className="text-ink-500 dark:text-zinc-400">Pick the solution an architect would choose, then see why.</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {decisions.map((item) => (
          <li key={item.slug}>
            <Link href={`/decisions/${item.slug}`} className="block rounded-lg border border-ink-100 p-4 hover:border-brand-500 hover:shadow-md hover:-translate-y-0.5 transition bg-white dark:border-zinc-800">
              <p className="font-medium">{item.title}</p>
              <p className="mt-1 text-sm text-ink-500 dark:text-zinc-400">{item.summary}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
