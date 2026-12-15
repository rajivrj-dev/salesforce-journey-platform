import type { Metadata } from "next";
import Link from "next/link";
import { warRooms } from "@/content/registry";

export const metadata: Metadata = { title: "War Rooms" };

export default function ListPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">War Rooms</h1>
      <p className="text-zinc-600 dark:text-zinc-400">Diagnose real production incidents from the evidence a support team would have.</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {warRooms.map((item) => (
          <li key={item.slug}>
            <Link href={`/war-rooms/${item.slug}`} className="block rounded-lg border border-zinc-200 p-4 hover:border-sky-600 dark:border-zinc-800">
              <p className="font-medium">{item.title}</p>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{item.summary}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
