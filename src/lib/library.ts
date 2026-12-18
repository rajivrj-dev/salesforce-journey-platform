import "server-only";
import type { ErrorEntry, IncidentEntry } from "@/content/registry";
import type { CertUpdate, Deadline, Highlight, Source } from "@/content/updates";
import { publishedCards as cachedCards, publishedEntry, seedBody, seedCards, type ContentCard } from "@/lib/content-store";
import type { ContentKind } from "@/lib/content-kinds";

/**
 * List reads fall back to the code seed if the database fails, so public pages (the landing page,
 * /updates, the libraries) never break on a database outage. The fallback is cached for a minute only.
 */
async function publishedCards(kind: ContentKind): Promise<ContentCard[]> {
  try {
    return await cachedCards(kind);
  } catch (e) {
    console.error(`[library] reading ${kind} failed, showing the seed`, e);
    return seedCards(kind);
  }
}

/**
 * The body of a lesson, deep dive, war room, decision or scenario set (their list is in the registry).
 * Falls back to the code seed if the database fails; null only if the entry is missing everywhere.
 */
export async function courseBody(kind: "module" | "deep-dive" | "war-room" | "decision" | "scenario", slug: string): Promise<string | null> {
  try {
    return (await publishedEntry(kind, slug))?.body ?? (await seedBody(kind, slug));
  } catch (e) {
    console.error(`[library] reading ${kind}/${slug} failed, showing the seed`, e);
    return seedBody(kind, slug);
  }
}

/** Typed views of the library content stored in the database (see content-store.ts). */

const toError = (c: ContentCard): ErrorEntry => ({ slug: c.slug, code: c.title, summary: c.summary, category: c.meta.category as ErrorEntry["category"] });

const toIncident = (c: ContentCard): IncidentEntry => ({
  slug: c.slug,
  title: c.title,
  summary: c.summary,
  org: String(c.meta.org ?? ""),
  when: String(c.meta.when ?? ""),
  kind: c.meta.kind as IncidentEntry["kind"],
  category: c.meta.category as IncidentEntry["category"],
});

export const listErrors = async () => (await publishedCards("error")).map(toError);
export const listIncidents = async () => (await publishedCards("incident")).map(toIncident);

export async function getError(slug: string) {
  const e = await publishedEntry("error", slug);
  return e ? { ...toError(e), body: e.body } : null;
}

export async function getIncident(slug: string) {
  const e = await publishedEntry("incident", slug);
  return e ? { ...toIncident(e), body: e.body } : null;
}

export type Release = { name: string; summary: string; milestones: { date: string; label: string }[]; sources: Source[] };

/** The curated part of /updates: the newest published release, deadlines, highlights and certification news. */
export async function releaseNotes() {
  const [releases, deadlines, highlights, certs] = await Promise.all([
    publishedCards("release"),
    publishedCards("deadline"),
    publishedCards("highlight"),
    publishedCards("cert-update"),
  ]);
  // The release with the latest milestone is the one coming up.
  const last = (c: ContentCard) => ((c.meta.milestones as { date: string }[]) ?? []).at(-1)?.date ?? "";
  const r = [...releases].sort((a, b) => last(b).localeCompare(last(a)))[0];
  const all = [...releases, ...deadlines, ...highlights, ...certs];
  return {
    release: r ? ({ name: r.title, summary: r.summary, milestones: (r.meta.milestones as Release["milestones"]) ?? [], sources: (r.meta.sources as Source[]) ?? [] } as Release) : null,
    deadlines: deadlines.map((c) => ({ title: c.title, ...c.meta }) as Deadline),
    highlights: highlights.map((c) => ({ title: c.title, ...c.meta }) as Highlight),
    certUpdates: certs.map((c) => ({ title: c.title, ...c.meta }) as CertUpdate),
    /** When the curated notes last changed. */
    checkedAt: all.reduce((m, c) => (c.updatedAt > m ? c.updatedAt : m), "").slice(0, 10),
  };
}
