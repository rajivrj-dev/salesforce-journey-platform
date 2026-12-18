/**
 * Types and roles for the curated part of /updates. The entries themselves (release milestones,
 * deadlines, highlights and certification news) are stored in the database and edited on
 * /admin/content; the daily job checks official sources weekly and drafts changes.
 */

export type Role = "admin" | "developer" | "architect" | "support";

export const roles: { id: Role; label: string; level: string }[] = [
  { id: "admin", label: "Admin", level: "Level 1" },
  { id: "developer", label: "Developer", level: "Levels 2–3" },
  { id: "architect", label: "Architect", level: "Levels 4–6" },
  { id: "support", label: "Production support", level: "Level 5" },
];

export type Source = { label: string; url: string; official?: boolean };

export type Deadline = {
  /** yyyy-mm-dd. Omitted when Salesforce has not fixed a date yet. */
  date?: string;
  dateNote?: string;
  title: string;
  kind: "Retirement" | "Enforced update" | "Security change";
  roles: Role[];
  meaning: string;
  action: string;
  sources: Source[];
};

export type Highlight = { title: string; tag: string; roles: Role[]; body: string; meaning: string; sources: Source[] };

export type CertUpdate = { title: string; date?: string; body: string; meaning: string; sources: Source[] };
