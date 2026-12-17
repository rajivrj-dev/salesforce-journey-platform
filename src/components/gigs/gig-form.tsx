"use client";

import Link from "next/link";
import { useAppRouter } from "@/lib/use-app-router";
import { useState } from "react";
import { call } from "@/components/community/api";
import { Editor } from "@/components/community/editor";
import { cleanTags, suggestedTags } from "@/lib/community-rules";
import { GIG_LIMITS, gigSizes, safetyNote, type GigInput } from "@/lib/gig-rules";
import { Pending } from "@/components/spinner";

const field = "w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

const template = `**What needs doing**


**Deliverables and how we'll check them**


**Deadline**
`;

/** Post or edit a gig. One column, the essentials only. */
export function GigForm({ initial, gigId }: { initial?: GigInput; gigId?: string }) {
  const router = useAppRouter();
  const [g, setG] = useState<GigInput>(
    initial ?? { title: "", description: template, skills: [], size: "small", budgetType: "fixed", budgetMin: 0, budgetMax: 0, location: "Remote" },
  );
  const [skill, setSkill] = useState("");
  const [saving, setBusy] = useState(false);
  // Stays true until the refreshed page has rendered, not just until the request returns.
  const busy = saving || router.pending;
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof GigInput>(k: K, v: GigInput[K]) => setG({ ...g, [k]: v });
  const addSkill = (raw: string) => {
    const [t] = cleanTags([raw]);
    if (t && !g.skills.includes(t) && g.skills.length < GIG_LIMITS.skills) set("skills", [...g.skills, t]);
    setSkill("");
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body = { ...g, description: g.description === template ? "" : g.description, skills: skill.trim() ? [...g.skills, skill] : g.skills };
    try {
      if (gigId) {
        await call(`/api/gigs/${gigId}`, "PATCH", body);
        router.push(`/gigs/${gigId}`);
      } else {
        const { id } = await call<{ id: string }>("/api/gigs", "POST", body);
        router.push(`/gigs/${id}`);
      }
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-7">
      <header>
        <Link href={gigId ? `/gigs/${gigId}` : "/gigs"} className="text-sm text-brand-700 hover:underline">← {gigId ? "Back to the gig" : "Gigs"}</Link>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">{gigId ? "Edit gig" : "Post a gig"}</h1>
        <p className="mt-1 text-ink-500">Clear scope gets better proposals. Members see their proven skills next to their proposal.</p>
      </header>

      <label className="block space-y-1.5">
        <span className="block text-sm font-semibold">Title</span>
        <input value={g.title} onChange={(e) => set("title", e.target.value)} maxLength={GIG_LIMITS.title.max} placeholder="e.g. Fix a record-triggered flow that times out on bulk loads" className={field} />
      </label>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Size</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {gigSizes.map((s) => (
            <label key={s.id} className={`cursor-pointer rounded-lg border px-3 py-2 text-sm ${g.size === s.id ? "border-brand-600 bg-brand-50" : "border-ink-200 hover:border-ink-500"}`}>
              <input type="radio" name="size" checked={g.size === s.id} onChange={() => set("size", s.id)} className="sr-only" />
              <span className="block font-semibold">{s.label}</span>
              <span className="text-xs text-ink-500">{s.guide}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <p className="text-sm font-semibold">Description</p>
        <Editor value={g.description} onChange={(v) => set("description", v)} label="Description" rows={10} />
        <p className="text-xs text-ink-500">Never include passwords, org IDs or customer data.</p>
      </div>

      <div className="grid gap-5 sm:grid-cols-4">
        <fieldset className="space-y-1.5 sm:col-span-1">
          <legend className="text-sm font-semibold">Budget</legend>
          <div className="flex rounded-lg bg-ink-50 p-0.5 text-xs font-medium">
            {(["fixed", "hourly"] as const).map((t) => (
              <button key={t} type="button" onClick={() => set("budgetType", t)} className={`flex-1 rounded-md px-2 py-1.5 ${g.budgetType === t ? "bg-white text-ink-900 shadow-sm" : "text-ink-500"}`}>
                {t === "fixed" ? "Fixed" : "Hourly"}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="space-y-1.5">
          <span className="block text-sm font-semibold">From (₹)</span>
          <input type="number" min={1} value={g.budgetMin || ""} onChange={(e) => set("budgetMin", Number(e.target.value))} className={field} />
        </label>
        <label className="space-y-1.5">
          <span className="block text-sm font-semibold">To (₹)</span>
          <input type="number" min={1} value={g.budgetMax || ""} onChange={(e) => set("budgetMax", Number(e.target.value))} className={field} />
        </label>
        <label className="space-y-1.5">
          <span className="block text-sm font-semibold">Location</span>
          <input value={g.location} onChange={(e) => set("location", e.target.value)} maxLength={GIG_LIMITS.location} className={field} />
        </label>
      </div>

      <div className="space-y-2">
        <label htmlFor="gig-skill" className="block text-sm font-semibold">Skills needed</label>
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-ink-200 bg-white px-3 py-2 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
          {g.skills.map((s) => (
            <span key={s} className="inline-flex items-center gap-1 rounded-md bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
              {s}
              <button type="button" aria-label={`Remove ${s}`} onClick={() => set("skills", g.skills.filter((x) => x !== s))} className="text-brand-700/60 hover:text-brand-700">×</button>
            </span>
          ))}
          {g.skills.length < GIG_LIMITS.skills && (
            <input
              id="gig-skill"
              value={skill}
              onChange={(e) => setSkill(e.target.value)}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === ",") && skill.trim()) {
                  e.preventDefault();
                  addSkill(skill);
                }
              }}
              placeholder={g.skills.length ? "" : "flow, apex, integration…"}
              className="min-w-32 flex-1 py-0.5 text-sm outline-none"
            />
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {suggestedTags.filter((t) => !g.skills.includes(t) && t !== "career").slice(0, 12).map((t) => (
            <button key={t} type="button" onClick={() => addSkill(t)} className="rounded-md bg-ink-50 px-2 py-0.5 text-xs text-ink-500 hover:bg-brand-50 hover:text-brand-700">+ {t}</button>
          ))}
        </div>
      </div>

      <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-ink-700">{safetyNote}</p>
      {error && <p role="alert" className="rounded-md bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
      <div className="flex items-center gap-4">
        <button disabled={busy || g.title.trim().length < GIG_LIMITS.title.min} className="rounded-full bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50">
          <Pending when={busy}>{busy ? "Saving…" : gigId ? "Save changes" : "Post gig"}</Pending>
        </button>
        <Link href={gigId ? `/gigs/${gigId}` : "/gigs"} className="text-sm text-ink-500 hover:underline">Cancel</Link>
      </div>
    </form>
  );
}
