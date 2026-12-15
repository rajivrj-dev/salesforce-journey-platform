"use client";

import Link from "next/link";
import { useState } from "react";
import type { ErrorEntry } from "@/content/registry";

export function ErrorSearch({ entries }: { entries: ErrorEntry[] }) {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = needle
    ? entries.filter((e) => `${e.code} ${e.summary} ${e.category}`.toLowerCase().includes(needle))
    : entries;
  return (
    <div className="space-y-4">
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search, e.g. MIXED_DML or SOQL"
        className="w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"
      />
      <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
        {shown.map((e) => (
          <li key={e.slug}>
            <Link href={`/errors/${e.slug}`} className="flex flex-wrap items-baseline justify-between gap-2 p-4 hover:bg-zinc-50 dark:hover:bg-zinc-900">
              <span>
                <code className="font-mono text-sm font-semibold">{e.code}</code>
                <span className="block text-sm text-zinc-600 dark:text-zinc-400">{e.summary}</span>
              </span>
              <span className="text-xs text-zinc-500">{e.category}</span>
            </Link>
          </li>
        ))}
        {shown.length === 0 && <li className="p-4 text-sm text-zinc-500">No matching errors yet.</li>}
      </ul>
    </div>
  );
}
