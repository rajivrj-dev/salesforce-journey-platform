import type { ReactNode } from "react";

const styles = {
  bug: "border-red-300 bg-red-50 text-red-950 dark:border-red-900 dark:bg-red-950/40 dark:text-red-100",
  architect:
    "border-indigo-300 bg-indigo-50 text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-100",
  lab: "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100",
  note: "border-zinc-300 bg-zinc-50 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100",
} as const;

const labels = {
  bug: "Real bug",
  architect: "Architect lesson",
  lab: "Lab",
  note: "Note",
} as const;

export function Callout({
  type = "note",
  title,
  children,
}: {
  type?: keyof typeof styles;
  title?: string;
  children: ReactNode;
}) {
  return (
    <aside className={`not-prose my-6 rounded-lg border-l-4 p-4 ${styles[type]}`}>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide opacity-80">
        {labels[type]}
        {title ? `: ${title}` : ""}
      </p>
      <div className="space-y-2 text-sm leading-6">{children}</div>
    </aside>
  );
}
