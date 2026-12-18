import type { Metadata } from "next";
import { listErrors } from "@/lib/library";
import { ErrorSearch } from "./error-search";

export const metadata: Metadata = { title: "Error Encyclopedia" };

export default async function ErrorsPage() {
  const errors = await listErrors();
  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-semibold text-ink-900">Error Encyclopedia</h1>
      <p className="text-ink-500 dark:text-zinc-400">
        Search a Salesforce error to see what it means, why it happens, how to reproduce it and how to fix it.
      </p>
      <ErrorSearch entries={errors} />
    </div>
  );
}
