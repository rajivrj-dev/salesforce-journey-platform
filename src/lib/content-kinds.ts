/**
 * The kinds of library content stored in the database (table content_entry), their fields and
 * their checks. Client-safe: the admin editor renders its form from these specs, and the server
 * validates every save with the same rules.
 */
import { roles, type Role, type Source } from "@/content/updates";
import { decisions, deepDives, modules, scenarioSets, warRooms } from "@/content/registry";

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

type FieldType = "text" | "textarea" | "select" | "date" | "roles" | "sources" | "milestones";
export type FieldSpec = { key: string; label: string; type: FieldType; required?: boolean; options?: readonly string[]; hint?: string; max?: number };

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
   * Course content whose list (slugs, titles, levels, order) lives in code, src/content/registry.ts,
   * because XP, badges, the Pro paywall and the proxy read it. Only the body is edited here: these
   * entries can't be added, renamed, unpublished or retired on the admin page.
   */
  catalog?: boolean;
  /** Where a published entry shows up. */
  path: (slug: string) => string;
};

const lesson = (id: ContentKind, label: string, plural: string, path: (slug: string) => string): KindSpec => ({
  id,
  label,
  plural,
  titleLabel: "Title",
  hasSummary: false,
  hasBody: true,
  catalog: true,
  fields: [],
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
  lesson("module", "Lesson", "Lessons", (s) => {
    const m = modules.find((x) => x.slug === s);
    return m ? `/path/${m.level}/${s}` : "/path";
  }),
  lesson("deep-dive", "Deep dive", "Deep dives", (s) => `/deep-dive/${s}`),
  lesson("war-room", "War room", "War rooms", (s) => `/war-rooms/${s}`),
  lesson("decision", "Decision", "Decisions", (s) => `/decisions/${s}`),
  lesson("scenario", "Scenario set", "Scenario sets", (s) => `/scenarios/${s}`),
];

export const getKind = (id: string) => contentKinds.find((k) => k.id === id);

/** The code list behind a catalog kind: its titles are the ones shown, whatever the database row says. */
export function catalogTitle(kind: string, slug: string): string | undefined {
  const list: { slug: string; title: string }[] | undefined = (
    { module: modules, "deep-dive": deepDives, "war-room": warRooms, decision: decisions, scenario: scenarioSets } as Record<string, { slug: string; title: string }[]>
  )[kind];
  return list?.find((x) => x.slug === slug)?.title;
}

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
