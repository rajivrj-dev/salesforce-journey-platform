"use client";

import { useState } from "react";
import type { CertUpdate, Deadline, Highlight, Role, Source } from "@/content/updates";
import { roles } from "@/content/updates";
import { formatDate } from "./format";

const DAY = 86_400_000;

function status(d: Deadline, today: string) {
  if (!d.date) return { label: "Date not fixed", tone: "bg-ink-50 text-ink-500", note: "" };
  const days = Math.round((Date.parse(d.date) - Date.parse(today)) / DAY);
  if (days <= 0) return { label: "In effect", tone: "bg-red-50 text-red-700", note: "" };
  if (days <= 45) return { label: "Due soon", tone: "bg-gold-100 text-gold-600", note: `in ${days} day${days === 1 ? "" : "s"}` };
  return { label: "Upcoming", tone: "bg-brand-50 text-brand-700", note: `in ${days} days` };
}

export function Sources({ sources }: { sources: Source[] }) {
  return (
    <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-500">
      <span>Source:</span>
      {sources.map((s) => (
        <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="underline decoration-ink-200 underline-offset-2 hover:text-brand-700">
          {s.label}
          {s.official && <span className="ml-1 rounded bg-brand-50 px-1 text-[10px] font-semibold text-brand-700 no-underline">official</span>}
        </a>
      ))}
    </p>
  );
}

function RoleTags({ ids }: { ids: Role[] }) {
  return (
    <span className="flex flex-wrap gap-1">
      {ids.map((id) => (
        <span key={id} className="rounded-full border border-ink-100 px-2 py-0.5 text-[11px] text-ink-500">
          {roles.find((r) => r.id === id)?.label}
        </span>
      ))}
    </span>
  );
}

export function UpdatesBoard({
  deadlines,
  highlights,
  certUpdates,
  today,
}: {
  deadlines: Deadline[];
  highlights: Highlight[];
  certUpdates: CertUpdate[];
  today: string;
}) {
  const [role, setRole] = useState<Role | "all">("all");
  const show = (r: Role[]) => role === "all" || r.includes(role);

  const sorted = [...deadlines].sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"));
  const upcoming = sorted.filter((d) => !d.date || d.date > today).filter((d) => show(d.roles));
  const inEffect = sorted.filter((d) => d.date && d.date <= today).filter((d) => show(d.roles)).reverse();
  const shownHighlights = highlights.filter((h) => show(h.roles));

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Show updates for">
        <span className="mr-1 text-sm text-ink-500">Show what matters for:</span>
        {[{ id: "all" as const, label: "Everyone", level: "" }, ...roles].map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setRole(r.id)}
            aria-pressed={role === r.id}
            className={`rounded-full border px-3 py-1.5 text-sm transition ${
              role === r.id ? "border-brand-600 bg-brand-600 text-white" : "border-ink-100 bg-white text-ink-700 hover:border-brand-500"
            }`}
          >
            {r.label}
            {r.level && <span className={`ml-1.5 text-[11px] ${role === r.id ? "text-brand-100" : "text-ink-500"}`}>{r.level}</span>}
          </button>
        ))}
      </div>

      <section aria-labelledby="deadlines">
        <h2 id="deadlines" className="text-2xl font-semibold text-ink-900">Coming up: retirements and enforced changes</h2>
        <p className="mt-1 text-sm text-ink-500">
          These change how existing orgs behave, whether or not anyone opts in. Your own org’s list is in Setup → Release Updates.
        </p>
        <DeadlineList items={upcoming} today={today} empty="Nothing upcoming for this role." />
        {inEffect.length > 0 && (
          <details className="mt-6 rounded-xl border border-ink-100 bg-white p-4">
            <summary className="cursor-pointer text-sm font-medium text-ink-700">
              Already in effect ({inEffect.length}): check these first when something “suddenly” breaks
            </summary>
            <DeadlineList items={inEffect} today={today} empty="" />
          </details>
        )}
      </section>

      <section aria-labelledby="highlights">
        <h2 id="highlights" className="text-2xl font-semibold text-ink-900">Agentforce and platform highlights</h2>
        <p className="mt-1 text-sm text-ink-500">New capabilities from the current release (Winter ’27) worth knowing for interviews and projects.</p>
        {shownHighlights.length === 0 ? (
          <p className="mt-4 text-sm text-ink-500">No highlights tagged for this role.</p>
        ) : (
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {shownHighlights.map((h) => (
              <li key={h.title} className="rounded-xl border border-ink-100 bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">{h.tag}</span>
                  <RoleTags ids={h.roles} />
                </div>
                <h3 className="mt-3 font-semibold text-ink-900">{h.title}</h3>
                <p className="mt-1 text-sm text-ink-700">{h.body}</p>
                <p className="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-sm text-ink-700">
                  <span className="font-semibold text-brand-700">What this means for you: </span>
                  {h.meaning}
                </p>
                <Sources sources={h.sources} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="certs">
        <h2 id="certs" className="text-2xl font-semibold text-ink-900">Certification changes</h2>
        <ul className="mt-4 space-y-4">
          {certUpdates.map((c) => (
            <li key={c.title} className="rounded-xl border border-ink-100 bg-white p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-semibold text-ink-900">{c.title}</h3>
                {c.date && <span className="text-sm text-ink-500">{c.date > today ? "From" : "Since"} {formatDate(c.date)}</span>}
              </div>
              <p className="mt-1 text-sm text-ink-700">{c.body}</p>
              <p className="mt-3 rounded-lg bg-gold-100 px-3 py-2 text-sm text-ink-700">
                <span className="font-semibold text-gold-600">What this means for you: </span>
                {c.meaning}
              </p>
              <Sources sources={c.sources} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function DeadlineList({ items, today, empty }: { items: Deadline[]; today: string; empty: string }) {
  if (items.length === 0) return empty ? <p className="mt-4 text-sm text-ink-500">{empty}</p> : null;
  return (
    <ol className="mt-4 space-y-3">
      {items.map((d) => {
        const s = status(d, today);
        return (
          <li key={d.title} className="grid gap-4 rounded-xl border border-ink-100 bg-white p-5 sm:grid-cols-[9.5rem_1fr]">
            <div>
              <p className="font-display text-lg font-semibold text-ink-900">{d.date ? formatDate(d.date) : "To be confirmed"}</p>
              {d.dateNote && <p className="text-xs text-ink-500">{d.dateNote}</p>}
              <p className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${s.tone}`}>{s.label}</span>
                {s.note && <span className="text-xs text-ink-500">{s.note}</span>}
              </p>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium uppercase tracking-wide text-ink-500">{d.kind}</span>
                <RoleTags ids={d.roles} />
              </div>
              <h3 className="mt-1 font-semibold text-ink-900">{d.title}</h3>
              <p className="mt-1 text-sm text-ink-700">
                <span className="font-medium text-ink-900">What this means: </span>
                {d.meaning}
              </p>
              <p className="mt-1 text-sm text-ink-700">
                <span className="font-medium text-ink-900">Do this: </span>
                {d.action}
              </p>
              <Sources sources={d.sources} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
