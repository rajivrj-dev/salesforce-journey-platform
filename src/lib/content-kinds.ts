/**
 * The kinds of library content stored in the database (table content_entry), their fields and
 * their checks. Client-safe: the admin editor renders its form from these specs, and the server
 * validates every save with the same rules.
 */
import { roles, type Role, type Source } from "@/content/updates";
import { levels } from "@/content/registry";

export type ContentKind =
  | "incident"
  | "error"
  | "release"
  | "deadline"
  | "highlight"
  | "cert-update"
  | "module"
  | "deep-dive"
  | "war-room"
  | "decision"
  | "scenario";
export type ContentStatus = "draft" | "published" | "retired";
export type ContentSource = "seed" | "admin" | "ai";

export const incidentCategories = ["Platform outage", "Security", "Cloud and internet", "Deployment", "Governor limits", "Large data", "Integration"] as const;
export const errorCategories = ["Data", "Security", "Automation", "Apex", "Locking", "Integration"] as const;
export const deadlineKinds = ["Retirement", "Enforced update", "Security change"] as const;
export const roleIds = roles.map((r) => r.id);

type FieldType = "text" | "textarea" | "select" | "date" | "roles" | "sources" | "milestones" | "number" | "tags";
export type FieldSpec = { key: string; label: string; type: FieldType; required?: boolean; options?: readonly string[]; hint?: string; max?: number; min?: number };

export type KindSpec = {
  id: ContentKind;
  label: string;
  plural: string;
  /** What the title field means for this kind. */
  titleLabel: string;
  hasSummary: boolean;
  /** Incidents and errors have an MDX page body. */
  hasBody: boolean;
  fields: FieldSpec[];
  /**
   * Course pages (lessons, deep dives, war rooms, decisions, scenario sets): they form the catalog
   * (src/lib/catalog.ts) that XP, badges, the guided path and the Pro paywall read.
   */
  catalog?: boolean;
  /** Where a published entry shows up. */
  path: (slug: string, meta?: Record<string, unknown>) => string;
};

export const levelSlugs = levels.map((l) => l.slug);
const levelField: FieldSpec = {
  key: "level",
  label: "Level",
  type: "select",
  required: true,
  options: levelSlugs,
  hint: `Levels ${levels.map((l) => `${l.number} = ${l.slug}`).join(", ")}. Levels 2 and up are Pro.`,
};

const lesson = (id: ContentKind, label: string, plural: string, path: KindSpec["path"], fields: FieldSpec[]): KindSpec => ({
  id,
  label,
  plural,
  titleLabel: "Title",
  hasSummary: true,
  hasBody: true,
  catalog: true,
  fields,
  path,
});

const sourcesField: FieldSpec = {
  key: "sources",
  label: "Sources",
  type: "sources",
  required: true,
  hint: "One per line: Label | https://link | official (add “official” only for salesforce.com, Trailhead and other Salesforce-run sites).",
};

export const contentKinds: KindSpec[] = [
  {
    id: "incident",
    label: "Incident",
    plural: "Incidents",
    titleLabel: "Title",
    hasSummary: true,
    hasBody: true,
    path: (s) => `/incidents/${s}`,
    fields: [
      { key: "kind", label: "Type", type: "select", required: true, options: ["Real public event", "Illustrative"], hint: "Real events must cite public sources in the body. Illustrative ones happen at GlobalMart." },
      { key: "org", label: "Who it happened to", type: "text", required: true, max: 80, hint: "e.g. Salesforce, Cloudflare, or GlobalMart (fictional)" },
      { key: "when", label: "Year", type: "text", required: true, max: 20, hint: "e.g. 2025, or Illustrative" },
      { key: "category", label: "Category", type: "select", required: true, options: incidentCategories },
    ],
  },
  {
    id: "error",
    label: "Error",
    plural: "Errors",
    titleLabel: "Error code or message",
    hasSummary: true,
    hasBody: true,
    path: (s) => `/errors/${s}`,
    fields: [{ key: "category", label: "Category", type: "select", required: true, options: errorCategories }],
  },
  {
    id: "release",
    label: "Release",
    plural: "Releases",
    titleLabel: "Release name",
    hasSummary: true,
    hasBody: false,
    path: () => "/updates",
    fields: [
      { key: "milestones", label: "Milestones", type: "milestones", required: true, hint: "One per line: yyyy-mm-dd | what happens" },
      sourcesField,
    ],
  },
  {
    id: "deadline",
    label: "Deadline",
    plural: "Deadlines",
    titleLabel: "Change",
    hasSummary: false,
    hasBody: false,
    path: () => "/updates",
    fields: [
      { key: "date", label: "Date", type: "date", hint: "Leave empty when Salesforce hasn't fixed a date." },
      { key: "dateNote", label: "Date note", type: "text", max: 120, hint: "Shown when there's no date, e.g. “Spring ’27”." },
      { key: "kind", label: "Type", type: "select", required: true, options: deadlineKinds },
      { key: "roles", label: "Who it affects", type: "roles", required: true },
      { key: "meaning", label: "What it means", type: "textarea", required: true, max: 600 },
      { key: "action", label: "What to do", type: "textarea", required: true, max: 600 },
      sourcesField,
    ],
  },
  {
    id: "highlight",
    label: "Release highlight",
    plural: "Release highlights",
    titleLabel: "Feature",
    hasSummary: false,
    hasBody: false,
    path: () => "/updates",
    fields: [
      { key: "tag", label: "Tag", type: "text", required: true, max: 40, hint: "e.g. Agentforce, Flow, Security" },
      { key: "roles", label: "Who it's for", type: "roles", required: true },
      { key: "body", label: "What's new", type: "textarea", required: true, max: 600 },
      { key: "meaning", label: "What it means", type: "textarea", required: true, max: 600 },
      sourcesField,
    ],
  },
  {
    id: "cert-update",
    label: "Certification update",
    plural: "Certification updates",
    titleLabel: "Title",
    hasSummary: false,
    hasBody: false,
    path: () => "/updates",
    fields: [
      { key: "date", label: "Date", type: "date" },
      { key: "body", label: "Details", type: "textarea", required: true, max: 800 },
      { key: "meaning", label: "What it means", type: "textarea", required: true, max: 600 },
      sourcesField,
    ],
  },
  lesson("module", "Lesson", "Lessons", (s, meta) => (typeof meta?.level === "string" ? `/path/${meta.level}/${s}` : "/path"), [
    levelField,
    { key: "number", label: "Module number", type: "number", required: true, min: 1, max: 999, hint: "Sets the order within the level (and the “Module 12” label)." },
  ]),
  lesson("deep-dive", "Deep dive", "Deep dives", (s) => `/deep-dive/${s}`, [
    levelField,
    { key: "module", label: "Lesson it belongs to (slug)", type: "text", required: true, max: 80, hint: "e.g. triggers. It is listed under that lesson." },
    { key: "minutes", label: "Minutes to read", type: "number", required: true, min: 1, max: 120 },
    { key: "tags", label: "Tags", type: "tags", hint: "Comma separated, e.g. Apex, Async" },
  ]),
  lesson("war-room", "War room", "War rooms", (s) => `/war-rooms/${s}`, [
    { key: "number", label: "War room number", type: "number", required: true, min: 1, max: 999, hint: "Sets the order. War rooms are Pro." },
  ]),
  lesson("decision", "Decision", "Decisions", (s) => `/decisions/${s}`, []),
  lesson("scenario", "Scenario set", "Scenario sets", (s) => `/scenarios/${s}`, [
    { key: "difficulty", label: "Difficulty", type: "select", required: true, options: ["Beginner", "Intermediate", "Expert"] },
  ]),
];

export const getKind = (id: string) => contentKinds.find((k) => k.id === id);

/** Cache tags of stored content: everything, and one kind. */
export const TAG = "content";
export const kindTag = (kind: string) => `content:${kind}`;

export class ContentError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export type ContentInput = { slug: string; title: string; summary: string; meta: Record<string, unknown>; body: string };

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[’'“”"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80)
    .replace(/-$/, "");

const text = (v: unknown, field: string, max: number, required: boolean) => {
  const s = typeof v === "string" ? v.trim() : "";
  if (required && !s) throw new ContentError(`${field} is required.`);
  if (s.length > max) throw new ContentError(`${field} is too long (max ${max} characters).`);
  return s;
};

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

function httpsUrl(raw: string, field: string) {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new ContentError(`${field}: “${raw.slice(0, 60)}” isn't a link.`);
  }
  if (u.protocol !== "https:") throw new ContentError(`${field}: links must start with https://.`);
  return u.toString();
}

function sources(v: unknown, field: string, required: boolean): Source[] {
  const list = Array.isArray(v) ? v : [];
  const out = list.slice(0, 8).map((s) => {
    const o = (s ?? {}) as Record<string, unknown>;
    const label = text(o.label, `${field} label`, 160, true);
    return { label, url: httpsUrl(String(o.url ?? ""), field), ...(o.official === true ? { official: true } : {}) };
  });
  if (required && !out.length) throw new ContentError(`Add at least one source.`);
  return out;
}

/** Checks and cleans an entry from the admin form or the daily job. Throws ContentError. Doesn't check the MDX body (see mdx-content.tsx). */
export function validateContent(kindId: string, body: Record<string, unknown>): ContentInput {
  const kind = getKind(kindId);
  if (!kind) throw new ContentError("Unknown content type.");
  const title = text(body.title, kind.titleLabel, 200, true);
  const slug = slugify(typeof body.slug === "string" && body.slug.trim() ? body.slug : title);
  if (!slug) throw new ContentError("The slug needs letters or numbers.");
  const summary = kind.hasSummary ? text(body.summary, "Summary", 400, true) : "";
  const mdx = kind.hasBody ? text(body.body, "Body", 40_000, true) : "";
  const rawMeta = (body.meta && typeof body.meta === "object" ? body.meta : {}) as Record<string, unknown>;
  const meta: Record<string, unknown> = {};
  for (const f of kind.fields) {
    const v = rawMeta[f.key];
    switch (f.type) {
      case "text":
      case "textarea": {
        const s = text(v, f.label, f.max ?? 400, Boolean(f.required));
        if (s) meta[f.key] = s;
        break;
      }
      case "select": {
        const s = typeof v === "string" ? v : "";
        if (!f.options?.includes(s)) {
          if (f.required) throw new ContentError(`Pick a ${f.label.toLowerCase()}.`);
        } else meta[f.key] = s;
        break;
      }
      case "date": {
        const s = typeof v === "string" ? v.trim() : "";
        if (s && !isDate(s)) throw new ContentError(`${f.label} must be a date (yyyy-mm-dd).`);
        if (s) meta[f.key] = s;
        else if (f.required) throw new ContentError(`${f.label} is required.`);
        break;
      }
      case "roles": {
        const list = (Array.isArray(v) ? v : []).filter((r): r is Role => roleIds.includes(r as Role));
        if (f.required && !list.length) throw new ContentError(`Pick at least one role for “${f.label}”.`);
        meta[f.key] = [...new Set(list)];
        break;
      }
      case "sources":
        meta[f.key] = sources(v, f.label, Boolean(f.required));
        break;
      case "number": {
        const raw = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
        if (Number.isNaN(raw)) {
          if (f.required) throw new ContentError(`${f.label} is required.`);
          break;
        }
        if (!Number.isInteger(raw) || raw < (f.min ?? 0) || raw > (f.max ?? 1e6))
          throw new ContentError(`${f.label} must be a whole number from ${f.min ?? 0} to ${f.max ?? 1e6}.`);
        meta[f.key] = raw;
        break;
      }
      case "tags": {
        const list = (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : [])
          .map((t) => (typeof t === "string" ? t.trim().slice(0, 30) : ""))
          .filter(Boolean);
        meta[f.key] = [...new Set(list)].slice(0, 8);
        break;
      }
      case "milestones": {
        const list = (Array.isArray(v) ? v : []).slice(0, 20).map((m) => {
          const o = (m ?? {}) as Record<string, unknown>;
          const date = String(o.date ?? "").trim();
          if (!isDate(date)) throw new ContentError(`Milestone dates must be yyyy-mm-dd.`);
          return { date, label: text(o.label, "Milestone", 160, true) };
        });
        if (f.required && !list.length) throw new ContentError("Add at least one milestone.");
        meta[f.key] = list.sort((a, b) => a.date.localeCompare(b.date));
        break;
      }
    }
  }
  if (kind.id === "incident" && meta.kind === "Real public event" && !/\]\(https:\/\//.test(mdx))
    throw new ContentError("A real incident must link its public sources in the body (a “## Sources” list of https links).");
  if (kind.id === "incident" && meta.kind === "Illustrative") meta.when = "Illustrative";
  if (kind.id === "deep-dive") meta.module = slugify(String(meta.module ?? ""));
  return { slug, title, summary, meta, body: mdx };
}

/* ---------- Line formats used by the admin form ---------- */

export const formatSources = (list: Source[] = []) => list.map((s) => [s.label, s.url, s.official ? "official" : ""].filter(Boolean).join(" | ")).join("\n");

export const parseSources = (raw: string): Source[] =>
  raw
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [label = "", url = "", flag = ""] = l.split("|").map((p) => p.trim());
      return { label, url, ...(flag.toLowerCase() === "official" ? { official: true } : {}) };
    });

export const formatMilestones = (list: { date: string; label: string }[] = []) => list.map((m) => `${m.date} | ${m.label}`).join("\n");

export const parseMilestones = (raw: string) =>
  raw
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [date = "", ...rest] = l.split("|").map((p) => p.trim());
      return { date, label: rest.join(" | ") };
    });
