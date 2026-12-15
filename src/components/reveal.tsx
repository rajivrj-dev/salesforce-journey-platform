import type { ReactNode } from "react";

/** Hidden until the learner chooses to open it, e.g. the root cause of a war room. */
export function Reveal({ label = "Show the answer", children }: { label?: string; children: ReactNode }) {
  return (
    <details className="my-6 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <summary className="cursor-pointer font-medium text-sky-700 dark:text-sky-400">{label}</summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}
