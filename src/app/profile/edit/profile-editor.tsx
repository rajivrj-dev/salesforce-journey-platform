"use client";

import Link from "next/link";
import { useAppRouter } from "@/lib/use-app-router";
import { useEffect, useState } from "react";
import { call } from "@/components/community/api";
import { Editor } from "@/components/community/editor";
import { useProgress } from "@/components/progress-provider";
import { cleanTags, suggestedTags } from "@/lib/community-rules";
import { certifications, TALENT_LIMITS, workTypes, type ProfileInput } from "@/lib/talent-rules";
import { LogoLoader } from "@/components/logo-loader";
import { Pending } from "@/components/spinner";

const field = "w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

/** Public profile editor: who you are, what you can do, and whether you're open to work. */
export default function ProfileEditor() {
  const router = useAppRouter();
  const { signedIn, loaded, user } = useProgress();
  const [p, setP] = useState<ProfileInput | null>(null);
  const [skill, setSkill] = useState("");
  const [saving, setBusy] = useState(false);
  // Stays true until the refreshed page has rendered, not just until the request returns.
  const busy = saving || router.pending;
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!signedIn) return;
    call<ProfileInput>("/api/talent/profile", "GET")
      .then(setP)
      .catch(() => setError("Couldn't load your profile. Refresh to try again."));
  }, [signedIn]);

  if (!loaded) return <LogoLoader size="section" className="min-h-96" />;
  if (!signedIn) return <p className="text-ink-500"><Link href="/login?next=/profile/edit" className="font-semibold text-brand-700 hover:underline">Sign in</Link> to edit your profile.</p>;
  if (!p) return error ? <p className="text-ink-500">{error}</p> : <LogoLoader size="section" className="min-h-96" />;

  const set = <K extends keyof ProfileInput>(k: K, v: ProfileInput[K]) => setP({ ...p, [k]: v });
  const toggle = (k: "certifications" | "workTypes", id: string) => set(k, p[k].includes(id) ? p[k].filter((x) => x !== id) : [...p[k], id]);
  const addSkill = (raw: string) => {
    const [t] = cleanTags([raw]);
    if (t && !p.skills.includes(t) && p.skills.length < TALENT_LIMITS.skills) set("skills", [...p.skills, t]);
    setSkill("");
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await call("/api/talent/profile", "PUT", { ...p, skills: skill.trim() ? [...p!.skills, skill] : p!.skills });
      router.push(`/members/${user?.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="mx-auto max-w-3xl space-y-8">
      <header>
        <Link href="/talent" className="text-sm text-brand-700 hover:underline">← Talent</Link>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Your public profile</h1>
        <p className="mt-1 text-ink-500">Members and businesses see this next to your exam passes, points and answers, which the site fills in for you.</p>
      </header>

      <label className="flex items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/50 px-5 py-4">
        <span>
          <span className="block font-semibold text-ink-900">Open to work</span>
          <span className="text-sm text-ink-500">Show a badge and appear when businesses filter for available people.</span>
        </span>
        <input type="checkbox" checked={p.openToWork} onChange={(e) => set("openToWork", e.target.checked)} className="h-5 w-5 accent-emerald-600" />
      </label>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="space-y-1.5 sm:col-span-2">
          <span className="block text-sm font-semibold">Headline</span>
          <input value={p.headline} onChange={(e) => set("headline", e.target.value)} maxLength={TALENT_LIMITS.headline} placeholder="e.g. Salesforce developer: Apex, LWC and integrations" className={field} />
        </label>
        <label className="space-y-1.5">
          <span className="block text-sm font-semibold">Country</span>
          <input value={p.country} onChange={(e) => set("country", e.target.value)} maxLength={TALENT_LIMITS.country} placeholder="e.g. India" className={field} />
        </label>
        <label className="space-y-1.5">
          <span className="block text-sm font-semibold">Years of Salesforce experience</span>
          <input type="number" min={0} max={TALENT_LIMITS.yearsMax} value={p.yearsExperience ?? ""} onChange={(e) => set("yearsExperience", e.target.value === "" ? null : Number(e.target.value))} className={field} />
        </label>
      </div>

      <div className="space-y-1.5">
        <p className="text-sm font-semibold">About you</p>
        <Editor value={p.bio} onChange={(v) => set("bio", v)} label="About you" rows={6} placeholder="Projects you've delivered, industries, what you enjoy solving." />
      </div>

      <div className="space-y-2">
        <label htmlFor="skill" className="block text-sm font-semibold">Skills <span className="font-normal text-ink-500">(up to {TALENT_LIMITS.skills})</span></label>
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-ink-200 bg-white px-3 py-2 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
          {p.skills.map((s) => (
            <span key={s} className="inline-flex items-center gap-1 rounded-md bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
              {s}
              <button type="button" aria-label={`Remove ${s}`} onClick={() => set("skills", p.skills.filter((x) => x !== s))} className="text-brand-700/60 hover:text-brand-700">×</button>
            </span>
          ))}
          {p.skills.length < TALENT_LIMITS.skills && (
            <input
              id="skill"
              value={skill}
              onChange={(e) => setSkill(e.target.value)}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === ",") && skill.trim()) {
                  e.preventDefault();
                  addSkill(skill);
                } else if (e.key === "Backspace" && !skill && p.skills.length) set("skills", p.skills.slice(0, -1));
              }}
              placeholder={p.skills.length ? "" : "apex, lwc, cpq…"}
              className="min-w-32 flex-1 py-0.5 text-sm outline-none"
            />
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {suggestedTags.filter((t) => !p.skills.includes(t) && t !== "career").slice(0, 14).map((t) => (
            <button key={t} type="button" onClick={() => addSkill(t)} disabled={p.skills.length >= TALENT_LIMITS.skills} className="rounded-md bg-ink-50 px-2 py-0.5 text-xs text-ink-500 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-40">+ {t}</button>
          ))}
        </div>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Salesforce certifications</legend>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {certifications.map((c) => (
            <label key={c.id} className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm ${p.certifications.includes(c.id) ? "border-gold-500 bg-gold-100/60" : "border-ink-100 hover:border-ink-200"}`}>
              <input type="checkbox" checked={p.certifications.includes(c.id)} onChange={() => toggle("certifications", c.id)} className="accent-amber-600" />
              {c.name}
            </label>
          ))}
        </div>
        <p className="text-xs text-ink-500">Shown as self-reported. Link your Trailhead profile below so people can check.</p>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Available for</legend>
        <div className="flex flex-wrap gap-2">
          {workTypes.map((w) => (
            <label key={w.id} className={`cursor-pointer rounded-full border px-3 py-1 text-sm ${p.workTypes.includes(w.id) ? "border-brand-600 bg-brand-50 font-medium text-brand-700" : "border-ink-200 text-ink-700"}`}>
              <input type="checkbox" checked={p.workTypes.includes(w.id)} onChange={() => toggle("workTypes", w.id)} className="sr-only" />
              {w.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-3">
        <label className="space-y-1.5">
          <span className="block text-sm font-semibold">Hourly rate (₹, optional)</span>
          <input type="number" min={0} max={TALENT_LIMITS.rateMax} value={p.rateInr ?? ""} onChange={(e) => set("rateInr", e.target.value === "" ? null : Number(e.target.value))} className={field} />
        </label>
        <label className="space-y-1.5">
          <span className="block text-sm font-semibold">LinkedIn</span>
          <input type="url" value={p.linkedinUrl ?? ""} onChange={(e) => set("linkedinUrl", e.target.value || null)} placeholder="https://www.linkedin.com/in/…" className={field} />
        </label>
        <label className="space-y-1.5">
          <span className="block text-sm font-semibold">Trailhead</span>
          <input type="url" value={p.trailheadUrl ?? ""} onChange={(e) => set("trailheadUrl", e.target.value || null)} placeholder="https://www.salesforce.com/trailblazer/…" className={field} />
        </label>
      </div>

      {error && <p role="alert" className="rounded-md bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
      <div className="flex items-center gap-4">
        <button disabled={busy} className="rounded-full bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50"><Pending when={busy}>{busy ? "Saving…" : "Save profile"}</Pending></button>
        <Link href="/talent" className="text-sm text-ink-500 hover:underline">Cancel</Link>
      </div>
    </form>
  );
}
