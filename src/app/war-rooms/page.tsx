import type { Metadata } from "next";
import Link from "next/link";
import { getCatalog } from "@/lib/catalog";

export const metadata: Metadata = { title: "War Rooms" };

export default async function ListPage() {
  const { warRooms } = await getCatalog();
  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-semibold text-ink-900">War Rooms</h1>
      <p className="text-ink-500 dark:text-zinc-400">Diagnose real production incidents from the evidence a support team would have.</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {warRooms.map((item) => (
          <li key={item.slug}>
            <Link href={`/war-rooms/${item.slug}`} className="block rounded-lg border border-ink-100 p-4 hover:border-brand-500 hover:shadow-md hover:-translate-y-0.5 transition bg-white dark:border-zinc-800">
              <p className="font-medium">{item.title}</p>
              <p className="mt-1 text-sm text-ink-500 dark:text-zinc-400">{item.summary}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
