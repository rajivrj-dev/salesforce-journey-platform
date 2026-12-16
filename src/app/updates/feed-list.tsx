"use client";

import { useState } from "react";
import { formatDate } from "./format";
import type { FeedItem, FeedSourceId } from "@/lib/feeds";


export function FeedList({ items, sources }: { items: FeedItem[]; sources: { id: FeedSourceId; name: string }[] }) {
  const [source, setSource] = useState<FeedSourceId | "all">("all");
  const [limit, setLimit] = useState(9);
  const shown = items.filter((i) => source === "all" || i.source === source);
  const name = (id: FeedSourceId) => sources.find((s) => s.id === id)?.name ?? id;

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by source">
        {[{ id: "all" as const, name: "All sources" }, ...sources].map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={source === s.id}
            onClick={() => {
              setSource(s.id);
              setLimit(9);
            }}
            className={`rounded-full border px-3 py-1 text-sm transition ${
              source === s.id ? "border-ink-900 bg-ink-900 text-white" : "border-ink-100 bg-white text-ink-700 hover:border-ink-500"
            }`}
          >
            {s.name}
          </button>
        ))}
      </div>
      <ul className="mt-4 grid gap-3 md:grid-cols-3">
        {shown.slice(0, limit).map((i) => (
          <li key={i.link}>
            <a
              href={i.link}
              target="_blank"
              rel="noreferrer"
              className="flex h-full flex-col rounded-xl border border-ink-100 bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md"
            >
              <span className="text-xs text-ink-500">
                {name(i.source)} · {formatDate(i.published)}
              </span>
              <span className="mt-1.5 font-medium text-ink-900">{i.title}</span>
              {i.summary && <span className="mt-1.5 line-clamp-3 text-sm text-ink-500">{i.summary}</span>}
            </a>
          </li>
        ))}
      </ul>
      {shown.length > limit && (
        <button type="button" onClick={() => setLimit((l) => l + 9)} className="mt-4 text-sm font-medium text-brand-700 hover:underline">
          Show more ({shown.length - limit} left)
        </button>
      )}
    </div>
  );
}
