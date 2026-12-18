"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Pending } from "@/components/spinner";
import { useAppRouter } from "@/lib/use-app-router";
import { roles, type Source } from "@/content/updates";
import {
  contentKinds,
  formatMilestones,
  formatSources,
  getKind,
  parseMilestones,
  parseSources,
  type ContentKind,
  type FieldSpec,
  type KindSpec,
} from "@/lib/content-kinds";
import type { AutoPublish, ContentEntry, ContentSummary } from "@/lib/content-store";
import type { DailyResult } from "@/lib/daily-content";

type Run = { day: string; items: DailyResult["items"] | null; updatedAt: string };

type Props = {
  entries: ContentEntry[];
  summaries: ContentSummary[];
  filter: { kind?: string; status?: string; q?: string };
  autoPublish: AutoPublish;
  runs: Run[];
  daily: { generator: boolean; cron: boolean };
};

const input = "w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none";
const button = "rounded-full px-4 py-1.5 text-sm font-semibold transition disabled:opacity-50";
const primary = `${button} bg-brand-600 text-white hover:bg-brand-700`;
const secondary = `${button} border border-ink-200 bg-white text-ink-700 hover:border-brand-500`;

const statusStyle: Record<string, string> = {
  draft: "bg-amber-100 text-amber-900",
  published: "bg-emerald-100 text-emerald-900",
  retired: "bg-ink-100 text-ink-500",
};

const sourceLabel: Record<string, string> = { seed: "Original", admin: "By hand", ai: "Daily job" };

async function send(url: string, method: string, body: unknown) {
  const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.message ?? `Request failed (${r.status}).`);
  return data;
}

export default function ContentAdmin({ entries, summaries, filter, autoPublish, runs, daily }: Props) {
  const [creating, setCreating] = useState<ContentKind | null>(null);
  const [newKind, setNewKind] = useState<ContentKind>(() => {
    const k = getKind(filter.kind ?? "");
    return k && !k.catalog ? k.id : "incident";
  });
  return (
    <div className="space-y-8">
      <KindTable summaries={summaries} />
      <Daily autoPublish={autoPublish} runs={runs} daily={daily} />

      <section className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <form className="flex flex-1 flex-wrap items-end gap-2" action="/admin/content">
            <label className="text-xs font-semibold text-ink-500">
              Type
              <select name="kind" defaultValue={filter.kind ?? ""} className={`${input} mt-1 w-48`}>
                <option value="">All types</option>
                {contentKinds.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.plural}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-ink-500">
              Status
              <select name="status" defaultValue={filter.status ?? ""} className={`${input} mt-1 w-36`}>
                <option value="">Any</option>
                <option value="draft">Drafts</option>
                <option value="published">Published</option>
                <option value="retired">Retired</option>
              </select>
            </label>
            <label className="flex-1 text-xs font-semibold text-ink-500">
              Search
              <input name="q" defaultValue={filter.q ?? ""} placeholder="Title, slug or summary" className={`${input} mt-1`} />
            </label>
            <button className={secondary}>Filter</button>
          </form>
          <div className="flex items-end gap-2">
            <select aria-label="Type of new entry" value={newKind} onChange={(e) => setNewKind(e.target.value as ContentKind)} className={`${input} w-44`}>
              {contentKinds
                .filter((k) => !k.catalog)
                .map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.label}
                  </option>
                ))}
            </select>
            <button type="button" className={`${primary} whitespace-nowrap`} onClick={() => setCreating(newKind)}>
              New entry
            </button>
          </div>
        </div>

        {creating && <Editor kind={getKind(creating)!} onDone={() => setCreating(null)} />}

        <p className="text-sm text-ink-500">
          {entries.length} {entries.length === 1 ? "entry" : "entries"}
          {entries.length === 300 && " (first 300: filter to see more)"}. Drafts first, newest first.
        </p>
        <ul className="space-y-3">
          {entries.map((e) => (
            <Row key={`${e.kind}/${e.slug}`} entry={e} />
          ))}
        </ul>
      </section>
    </div>
  );
}

function KindTable({ summaries }: { summaries: ContentSummary[] }) {
  const by = new Map(summaries.map((s) => [s.kind, s]));
  return (
    <section className="overflow-x-auto rounded-2xl border border-ink-100 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-500">
          <tr>
            <th className="px-4 py-2">Type</th>
            <th className="px-3 py-2 text-right">Live</th>
            <th className="px-3 py-2 text-right">Drafts</th>
            <th className="px-3 py-2 text-right">Retired</th>
          </tr>
        </thead>
        <tbody>
          {contentKinds.map((k) => {
            const s = by.get(k.id);
            return (
              <tr key={k.id} className="border-t border-ink-100">
                <td className="px-4 py-2">
                  <Link href={`/admin/content?kind=${k.id}`} className="font-medium text-ink-900 hover:text-brand-700">
                    {k.plural}
                  </Link>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{s?.published ?? 0}</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {s?.drafts ? (
                    <Link href={`/admin/content?kind=${k.id}&status=draft`} className="font-semibold text-amber-700 hover:underline">
                      {s.drafts}
                    </Link>
                  ) : (
                    0
                  )}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{s?.retired ?? 0}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

const policies: { id: AutoPublish; label: string; detail: string }[] = [
  { id: "review", label: "Review everything", detail: "All daily additions are saved as drafts." },
  { id: "practice", label: "Auto-publish practice", detail: "Practice questions, illustrative incidents and errors go live; exam questions, real incidents and release changes wait for you." },
  { id: "all", label: "Auto-publish everything", detail: "Everything goes live the same day, exam questions included." },
];

function Daily({ autoPublish, runs, daily }: { autoPublish: AutoPublish; runs: Run[]; daily: Props["daily"] }) {
  const router = useAppRouter();
  const [policy, setPolicy] = useState(autoPublish);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function choose(next: AutoPublish) {
    setSaving(true);
    setMessage(null);
    try {
      await send("/api/admin/content/settings", "PUT", { autoPublish: next });
      setPolicy(next);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function runNow() {
    setRunning(true);
    setMessage(null);
    try {
      const r = (await send("/api/admin/daily-run", "POST", {})) as DailyResult;
      setMessage(r.items.map((i) => `${i.ok ? "✓" : "✗"} ${i.task}: ${i.detail}`).join("\n"));
      router.refresh();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setRunning(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-ink-100 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Daily additions</h2>
          <p className="mt-1 max-w-2xl text-sm text-ink-500">
            Every day at 01:00 UTC: 3 practice questions, 1 exam question, 1 incident (real and illustrative on alternate days) and 1 error entry.
            On Mondays it also checks official Salesforce sources for new release changes.
          </p>
        </div>
        <button type="button" className={secondary} onClick={runNow} disabled={running || !daily.generator}>
          <Pending when={running}>{running ? "Running… (up to 5 minutes)" : "Run now"}</Pending>
        </button>
      </div>
      {(!daily.generator || !daily.cron) && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          To switch it on, add {[!daily.generator && "ANTHROPIC_API_KEY", !daily.cron && "CRON_SECRET"].filter(Boolean).join(" and ")} in Vercel (Settings → Environment
          Variables), then redeploy.
        </p>
      )}
      <fieldset className="grid gap-2 sm:grid-cols-3" disabled={saving}>
        <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-500">What goes live on its own</legend>
        {policies.map((p) => (
          <label key={p.id} className={`cursor-pointer rounded-xl border p-3 text-sm ${policy === p.id ? "border-brand-500 bg-brand-50" : "border-ink-100"}`}>
            <input type="radio" name="policy" className="mr-2" checked={policy === p.id} onChange={() => choose(p.id)} />
            <span className="font-semibold">{p.label}</span>
            <span className="mt-1 block text-ink-500">{p.detail}</span>
          </label>
        ))}
      </fieldset>
      {message && <pre className="whitespace-pre-wrap rounded-lg bg-ink-50 p-3 text-xs text-ink-700">{message}</pre>}
      {runs.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium text-ink-700">Recent runs</summary>
          <ul className="mt-2 space-y-2">
            {runs.map((r) => (
              <li key={r.day} className="rounded-lg border border-ink-100 p-3">
                <p className="font-semibold">{r.day}</p>
                {r.items ? (
                  <ul className="mt-1 space-y-0.5 text-xs text-ink-700">
                    {r.items.map((i, n) => (
                      <li key={n}>
                        {i.ok ? "✓" : "✗"} {i.task}: {i.detail}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-ink-500">Started, no result recorded.</p>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function Row({ entry }: { entry: ContentEntry }) {
  const router = useAppRouter();
  const kind = getKind(entry.kind)!;
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = saving || router.pending;

  async function status(next: string) {
    setSaving(true);
    setError(null);
    try {
      await send(`/api/admin/content/${entry.kind}/${entry.slug}`, "PATCH", { status: next });
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="rounded-2xl border border-ink-100 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={`rounded-full px-2 py-0.5 font-semibold ${statusStyle[entry.status]}`}>{entry.status}</span>
            <span className="rounded-full bg-ink-50 px-2 py-0.5 text-ink-700">{kind.label}</span>
            <span className="text-ink-500">{sourceLabel[entry.source] ?? entry.source}</span>
            <span className="text-ink-400">{entry.createdAt.slice(0, 10)}</span>
          </div>
          <p className="mt-1 font-semibold text-ink-900">{entry.title}</p>
          {entry.summary && <p className="text-sm text-ink-500">{entry.summary}</p>}
          {entry.note && <p className="mt-1 text-xs text-ink-400">{entry.note}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {entry.status === "published" && (
            <Link href={kind.path(entry.slug)} className={secondary} target="_blank">
              View
            </Link>
          )}
          <button type="button" className={secondary} onClick={() => setEditing((v) => !v)} disabled={busy}>
            {editing ? "Close" : "Edit"}
          </button>
          {!kind.catalog && entry.status !== "published" && (
            <button type="button" className={primary} onClick={() => status("published")} disabled={busy}>
              <Pending when={saving}>Publish</Pending>
            </button>
          )}
          {!kind.catalog && entry.status === "published" && (
            <button type="button" className={secondary} onClick={() => status("draft")} disabled={busy}>
              Unpublish
            </button>
          )}
          {!kind.catalog && entry.status !== "retired" && (
            <button type="button" className={secondary} onClick={() => status("retired")} disabled={busy}>
              Retire
            </button>
          )}
        </div>
      </div>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      {editing && <Editor kind={kind} entry={entry} onDone={() => setEditing(false)} />}
    </li>
  );
}

type FormState = { slug: string; title: string; summary: string; body: string; fields: Record<string, string | string[]> };

function toForm(kind: KindSpec, entry?: ContentEntry): FormState {
  const fields: FormState["fields"] = {};
  for (const f of kind.fields) {
    const v = entry?.meta[f.key];
    if (f.type === "roles") fields[f.key] = Array.isArray(v) ? (v as string[]) : [];
    else if (f.type === "sources") fields[f.key] = formatSources((v as Source[]) ?? []);
    else if (f.type === "milestones") fields[f.key] = formatMilestones((v as { date: string; label: string }[]) ?? []);
    else fields[f.key] = typeof v === "string" ? v : "";
  }
  return { slug: entry?.slug ?? "", title: entry?.title ?? "", summary: entry?.summary ?? "", body: entry?.body ?? "", fields };
}

function toMeta(kind: KindSpec, fields: FormState["fields"]) {
  const meta: Record<string, unknown> = {};
  for (const f of kind.fields) {
    const v = fields[f.key];
    if (f.type === "sources") meta[f.key] = parseSources(String(v ?? ""));
    else if (f.type === "milestones") meta[f.key] = parseMilestones(String(v ?? ""));
    else meta[f.key] = v;
  }
  return meta;
}

function Editor({ kind, entry, onDone }: { kind: KindSpec; entry?: ContentEntry; onDone: () => void }) {
  const router = useAppRouter();
  const [form, setForm] = useState(() => toForm(kind, entry));
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const busy = saving || router.pending;
  const setField = (key: string, v: string | string[]) => setForm((f) => ({ ...f, fields: { ...f.fields, [key]: v } }));

  async function check() {
    setChecking(true);
    try {
      const { problem } = await send("/api/admin/content/check", "POST", { body: form.body });
      setMessage(problem ? { ok: false, text: problem } : { ok: true, text: "The body is valid." });
    } catch (e) {
      setMessage({ ok: false, text: (e as Error).message });
    } finally {
      setChecking(false);
    }
  }

  async function save(e: FormEvent, publish = false) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    const payload = { slug: form.slug, title: form.title, summary: form.summary, body: form.body, meta: toMeta(kind, form.fields) };
    try {
      if (entry) await send(`/api/admin/content/${entry.kind}/${entry.slug}`, "PATCH", { entry: payload });
      else await send("/api/admin/content", "POST", { kind: kind.id, ...payload, publish });
      router.refresh();
      onDone();
    } catch (err) {
      setMessage({ ok: false, text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(e) => save(e)} className="mt-4 space-y-3 rounded-xl border border-ink-100 bg-ink-50/40 p-4">
      <p className="text-sm font-semibold">{entry ? `Edit ${kind.label.toLowerCase()}` : `New ${kind.label.toLowerCase()}`}</p>
      {kind.catalog ? (
        <p className="text-xs text-ink-500">Only the body is edited here. The title, level and order are set in code (src/content/registry.ts). Saving updates the live page at once.</p>
      ) : (
        <label className="block text-xs font-semibold text-ink-500">
          {kind.titleLabel}
          <input className={`${input} mt-1`} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required maxLength={200} />
        </label>
      )}
      {!entry && (
        <label className="block text-xs font-semibold text-ink-500">
          Slug (optional, made from the title)
          <input className={`${input} mt-1`} value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} maxLength={80} placeholder="e.g. cloudflare-outage-2025" />
        </label>
      )}
      {kind.hasSummary && (
        <label className="block text-xs font-semibold text-ink-500">
          Summary (one sentence)
          <input className={`${input} mt-1`} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} required maxLength={400} />
        </label>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {kind.fields.map((f) => (
          <Field key={f.key} spec={f} value={form.fields[f.key]} onChange={(v) => setField(f.key, v)} />
        ))}
      </div>
      {kind.hasBody && (
        <label className="block text-xs font-semibold text-ink-500">
          Body (MDX: Markdown plus Callout, DebugFlow, ChoiceQuiz, Compare, Flow, Mermaid, Reveal, DeepDive, QuestionSet)
          <textarea className={`${input} mt-1 h-96 font-mono text-xs`} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} required />
        </label>
      )}
      {message && <p className={`text-sm ${message.ok ? "text-emerald-700" : "text-red-700"}`}>{message.text}</p>}
      <div className="flex flex-wrap gap-2">
        <button className={primary} disabled={busy}>
          <Pending when={saving}>{entry ? "Save changes" : "Save as draft"}</Pending>
        </button>
        {!entry && (
          <button type="button" className={secondary} disabled={busy} onClick={(e) => save(e, true)}>
            Save and publish
          </button>
        )}
        {kind.hasBody && (
          <button type="button" className={secondary} disabled={checking} onClick={check}>
            <Pending when={checking}>Check body</Pending>
          </button>
        )}
        <button type="button" className={secondary} onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function Field({ spec, value, onChange }: { spec: FieldSpec; value: string | string[] | undefined; onChange: (v: string | string[]) => void }) {
  const wide = spec.type === "textarea" || spec.type === "sources" || spec.type === "milestones";
  const label = (
    <>
      {spec.label}
      {spec.required ? "" : " (optional)"}
    </>
  );
  const hint = spec.hint && <span className="mt-1 block font-normal text-ink-400">{spec.hint}</span>;
  if (spec.type === "roles") {
    const list = Array.isArray(value) ? value : [];
    return (
      <fieldset className="text-xs font-semibold text-ink-500">
        <legend>{label}</legend>
        <div className="mt-1 flex flex-wrap gap-3 font-normal text-ink-700">
          {roles.map((r) => (
            <label key={r.id} className="flex items-center gap-1">
              <input type="checkbox" checked={list.includes(r.id)} onChange={(e) => onChange(e.target.checked ? [...list, r.id] : list.filter((x) => x !== r.id))} />
              {r.label}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  const v = typeof value === "string" ? value : "";
  return (
    <label className={`block text-xs font-semibold text-ink-500 ${wide ? "sm:col-span-2" : ""}`}>
      {label}
      {spec.type === "select" ? (
        <select className={`${input} mt-1`} value={v} onChange={(e) => onChange(e.target.value)} required={spec.required}>
          <option value="">Pick…</option>
          {spec.options?.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      ) : wide ? (
        <textarea className={`${input} mt-1 h-24`} value={v} onChange={(e) => onChange(e.target.value)} required={spec.required} maxLength={spec.max} />
      ) : (
        <input type={spec.type === "date" ? "date" : "text"} className={`${input} mt-1`} value={v} onChange={(e) => onChange(e.target.value)} required={spec.required} maxLength={spec.max} />
      )}
      {hint}
    </label>
  );
}
