import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { getDb, isDbConfigured, schema } from "@/db";
import seed from "@/content/seed/library.json";
import lessonSeed from "@/content/seed/lessons.json";
import { catalogTitle, ContentError, getKind, type ContentInput, type ContentKind, type ContentSource, type ContentStatus } from "@/lib/content-kinds";
import { mdxProblem } from "@/lib/mdx-content";

/**
 * Library content in Postgres (table content_entry): incidents, errors, the curated release notes,
 * and the bodies of lessons, deep dives, war rooms, decisions and scenario sets (their list stays in
 * src/content/registry.ts, see KindSpec.catalog).
 *
 * src/content/seed/library.json and lessons.json are the one-time seed, inserted by scripts/migrate.mjs at build time
 * (never overwriting a row that exists). After that the database is the source of truth, edited on
 * /admin/content and added to by the daily job. Without a database (local builds) the seed is read-only.
 *
 * Learner reads are cached ("use cache") and tagged, so pages stay fast and static, and every admin
 * change or daily addition invalidates the tag at once.
 */

const { contentEntry } = schema;
type Row = typeof contentEntry.$inferSelect;

export type ContentEntry = {
  kind: ContentKind;
  slug: string;
  status: ContentStatus;
  source: ContentSource;
  title: string;
  summary: string;
  meta: Record<string, unknown>;
  body: string;
  sort: number;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
};

/** What list pages need: everything but the body. */
export type ContentCard = Omit<ContentEntry, "body" | "note" | "status" | "source">;

const TAG = "content";
const kindTag = (kind: string) => `content:${kind}`;

type SeedEntry = { kind: string; slug: string; title: string; summary: string; meta: Record<string, unknown>; body: string; sort: number };

function toEntry(r: Row): ContentEntry {
  return {
    kind: r.kind as ContentKind,
    slug: r.slug,
    status: r.status as ContentStatus,
    source: r.source as ContentSource,
    title: catalogTitle(r.kind, r.slug) ?? r.title,
    summary: r.summary,
    meta: r.meta,
    body: r.body,
    sort: r.sort,
    note: r.note,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    publishedAt: r.publishedAt?.toISOString() ?? null,
  };
}

function seedEntries(kind: ContentKind): ContentEntry[] {
  const file = getKind(kind)?.catalog ? lessonSeed : seed;
  const at = new Date(`${file.seededAt}T00:00:00Z`).toISOString();
  return (file.entries as SeedEntry[])
    .filter((e) => e.kind === kind)
    .map((e) => ({ ...e, kind, status: "published", source: "seed", note: null, createdAt: at, updatedAt: at, publishedAt: at }));
}

const card = (e: ContentEntry): ContentCard => {
  const { kind, slug, title, summary, meta, sort, createdAt, updatedAt, publishedAt } = e;
  return { kind, slug, title, summary, meta, sort, createdAt, updatedAt, publishedAt };
};

/* ---------- Reads for learners (cached) ---------- */

/** Published entries of a kind, without bodies, in display order. */
export async function publishedCards(kind: ContentKind): Promise<ContentCard[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAG, kindTag(kind));
  if (!isDbConfigured()) return seedEntries(kind).map(card);
  const rows = await getDb()
    .select()
    .from(contentEntry)
    .where(and(eq(contentEntry.kind, kind), eq(contentEntry.status, "published")))
    .orderBy(asc(contentEntry.sort), asc(contentEntry.createdAt), asc(contentEntry.slug));
  return rows.map((r) => card(toEntry(r)));
}

/** One published entry with its body, or null. */
export async function publishedEntry(kind: ContentKind, slug: string): Promise<ContentEntry | null> {
  "use cache";
  cacheLife("max");
  cacheTag(TAG, kindTag(kind));
  if (!isDbConfigured()) return seedEntries(kind).find((e) => e.slug === slug) ?? null;
  const [r] = await getDb()
    .select()
    .from(contentEntry)
    .where(and(eq(contentEntry.kind, kind), eq(contentEntry.slug, slug), eq(contentEntry.status, "published")));
  return r ? toEntry(r) : null;
}

/*
 * Seed fallbacks for when the database can't be reached. They are cached for a minute only and carry
 * the same tags, so a page rendered from the seed is regenerated soon and still hears admin edits,
 * instead of keeping the seed until the next deploy.
 */

/** The seed, as cards: what list pages show if the database can't be reached. */
export async function seedCards(kind: ContentKind): Promise<ContentCard[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG, kindTag(kind));
  return seedEntries(kind).map(card);
}

/** The seed body of one entry: what a page shows if the database can't be reached. */
export async function seedBody(kind: ContentKind, slug: string): Promise<string | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG, kindTag(kind));
  return seedEntries(kind).find((e) => e.slug === slug)?.body ?? null;
}

/** Marks every cached library read stale, so the next visit reads the database. */
export function contentChanged(kind?: ContentKind) {
  revalidateTag(kind ? kindTag(kind) : TAG, { expire: 0 });
}

/* ---------- Admin ---------- */

export type ContentFilter = { kind?: string; status?: string; q?: string };

export async function adminList(filter: ContentFilter): Promise<ContentEntry[]> {
  const where = [];
  if (filter.kind && getKind(filter.kind)) where.push(eq(contentEntry.kind, filter.kind));
  if (filter.status && ["draft", "published", "retired"].includes(filter.status)) where.push(eq(contentEntry.status, filter.status));
  if (filter.q) {
    const term = `%${filter.q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
    where.push(sql`(${contentEntry.title} ilike ${term} or ${contentEntry.slug} ilike ${term} or ${contentEntry.summary} ilike ${term})`);
  }
  const rows = await getDb()
    .select()
    .from(contentEntry)
    .where(where.length ? and(...where) : undefined)
    .orderBy(sql`case ${contentEntry.status} when 'draft' then 0 when 'published' then 1 else 2 end`, desc(contentEntry.createdAt), asc(contentEntry.slug))
    .limit(300);
  return rows.map(toEntry);
}

export type ContentSummary = { kind: string; published: number; drafts: number; retired: number };

export async function contentSummaries(): Promise<ContentSummary[]> {
  const rows = await getDb()
    .select({ kind: contentEntry.kind, status: contentEntry.status, n: sql<number>`count(*)::int` })
    .from(contentEntry)
    .groupBy(contentEntry.kind, contentEntry.status);
  const out = new Map<string, ContentSummary>();
  for (const r of rows) {
    const s = out.get(r.kind) ?? { kind: r.kind, published: 0, drafts: 0, retired: 0 };
    if (r.status === "published") s.published += r.n;
    else if (r.status === "draft") s.drafts += r.n;
    else s.retired += r.n;
    out.set(r.kind, s);
  }
  return [...out.values()];
}

/** Titles of every entry of a kind (any status), so generated content doesn't repeat them. */
export async function kindTitles(kind: ContentKind): Promise<string[]> {
  const rows = await getDb().select({ title: contentEntry.title }).from(contentEntry).where(eq(contentEntry.kind, kind));
  return rows.map((r) => r.title);
}

/** A few published entries of a kind with bodies, to show the generator the house style. */
export async function kindExamples(kind: ContentKind, n: number, where?: Record<string, string>): Promise<ContentEntry[]> {
  const rows = await getDb()
    .select()
    .from(contentEntry)
    .where(
      and(
        eq(contentEntry.kind, kind),
        eq(contentEntry.status, "published"),
        ...Object.entries(where ?? {}).map(([k, v]) => sql`${contentEntry.meta}->>${k} = ${v}`),
      ),
    )
    .orderBy(sql`random()`)
    .limit(n);
  return rows.map(toEntry);
}

async function getRow(kind: string, slug: string): Promise<Row> {
  const [r] = await getDb().select().from(contentEntry).where(and(eq(contentEntry.kind, kind), eq(contentEntry.slug, slug)));
  if (!r) throw new ContentError("Entry not found.", 404);
  return r;
}

export async function adminGet(kind: string, slug: string): Promise<ContentEntry> {
  return toEntry(await getRow(kind, slug));
}

async function checkBody(kind: ContentKind, input: ContentInput) {
  if (!getKind(kind)?.hasBody) return;
  const problem = await mdxProblem(input.body);
  if (problem) throw new ContentError(problem);
}

/**
 * Adds an entry. If its slug is taken (by any status, since slugs are never reused), a number is added.
 * Returns the slug it was saved under.
 */
export async function createEntry(
  kind: ContentKind,
  input: ContentInput,
  meta: { userId: string | null; source: "admin" | "ai"; note?: string; status?: "draft" | "published" },
): Promise<string> {
  if (getKind(kind)?.catalog) throw new ContentError("New lessons, deep dives, war rooms, decisions and scenario sets are added in code (src/content/registry.ts).");
  await checkBody(kind, input);
  const status = meta.status ?? "draft";
  const slug = await getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`content:${kind}`}))`);
    const taken = new Set(
      (await tx.select({ slug: contentEntry.slug }).from(contentEntry).where(and(eq(contentEntry.kind, kind), sql`${contentEntry.slug} like ${`${input.slug}%`}`))).map((r) => r.slug),
    );
    let slug = input.slug;
    for (let i = 2; taken.has(slug); i++) slug = `${input.slug}-${i}`;
    const [{ maxSort }] = await tx
      .select({ maxSort: sql<number>`coalesce(max(${contentEntry.sort}), -1)` })
      .from(contentEntry)
      .where(eq(contentEntry.kind, kind));
    await tx.insert(contentEntry).values({
      kind,
      slug,
      status,
      source: meta.source,
      title: input.title,
      summary: input.summary,
      meta: input.meta,
      body: input.body,
      sort: Number(maxSort) + 1,
      note: meta.note ?? null,
      createdBy: meta.userId,
      ...(status === "published" ? { publishedAt: new Date() } : {}),
    });
    return slug;
  });
  if (status === "published") contentChanged(kind);
  return slug;
}

/**
 * Saves an edit. Kind and slug never change once created (incident slugs are stored in completions).
 * Catalog kinds (lessons and the like) save only the body: their title and summary come from code.
 */
export async function updateEntry(kind: ContentKind, slug: string, input: ContentInput): Promise<void> {
  const r = await getRow(kind, slug);
  await checkBody(kind, input);
  const fields = getKind(kind)?.catalog ? { body: input.body } : { title: input.title, summary: input.summary, meta: input.meta, body: input.body };
  await getDb()
    .update(contentEntry)
    .set({ ...fields, updatedAt: new Date() })
    .where(and(eq(contentEntry.kind, kind), eq(contentEntry.slug, slug)));
  if (r.status === "published") contentChanged(kind);
}

/** Publishes, retires or returns an entry to draft. Entries are never deleted, so slugs are never reused. */
export async function setEntryStatus(kind: ContentKind, slug: string, status: ContentStatus): Promise<void> {
  if (!["draft", "published", "retired"].includes(status)) throw new ContentError("Unknown status.");
  if (getKind(kind)?.catalog) throw new ContentError("Lessons and other course pages stay published; edit the body instead.");
  const r = await getRow(kind, slug);
  if (status === "published") await checkBody(kind, { slug, title: r.title, summary: r.summary, meta: r.meta, body: r.body });
  await getDb()
    .update(contentEntry)
    .set({ status, updatedAt: new Date(), ...(status === "published" && !r.publishedAt ? { publishedAt: new Date() } : {}) })
    .where(and(eq(contentEntry.kind, kind), eq(contentEntry.slug, slug)));
  contentChanged(kind);
}

/* ---------- Settings ---------- */

/**
 * What the daily job may publish on its own:
 * "review" = nothing (all drafts), "practice" = practice questions, illustrative incidents and errors,
 * "all" = everything, exam questions and real-world incidents included.
 */
export type AutoPublish = "review" | "practice" | "all";
const AUTO_KEY = "daily_auto_publish";
// Rajiv chose "practice" (2026-12-18). Changeable on /admin/content.
export const DEFAULT_AUTO_PUBLISH: AutoPublish = "practice";

export async function getAutoPublish(): Promise<AutoPublish> {
  const [r] = await getDb().select().from(schema.appSetting).where(eq(schema.appSetting.key, AUTO_KEY));
  return r && ["review", "practice", "all"].includes(r.value) ? (r.value as AutoPublish) : DEFAULT_AUTO_PUBLISH;
}

export async function setAutoPublish(value: AutoPublish): Promise<void> {
  if (!["review", "practice", "all"].includes(value)) throw new ContentError("Unknown setting.");
  await getDb()
    .insert(schema.appSetting)
    .values({ key: AUTO_KEY, value })
    .onConflictDoUpdate({ target: schema.appSetting.key, set: { value, updatedAt: new Date() } });
}
