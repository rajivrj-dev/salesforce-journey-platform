import type { Metadata } from "next";
import { errors } from "@/content/registry";
import { ErrorSearch } from "./error-search";

export const metadata: Metadata = { title: "Error Encyclopedia" };

export default function ErrorsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Error Encyclopedia</h1>
      <p className="text-zinc-600 dark:text-zinc-400">
        Search a Salesforce error to see what it means, why it happens, how to reproduce it and how to fix it.
      </p>
      <ErrorSearch entries={errors} />
    </div>
  );
}
