import Link from "next/link";
import type { Metadata } from "next";
import { levels, modulesForLevel } from "@/content/registry";

export const metadata: Metadata = { title: "Learning path" };

export default function PathPage() {
  return (
    <div className="space-y-10">
      <h1 className="text-3xl font-bold tracking-tight">Learning path</h1>
      {levels.map((l) => {
        const mods = modulesForLevel(l.slug);
        return (
          <section key={l.slug} className="space-y-3">
            <h2 className="text-xl font-semibold">
              <span className="mr-2 font-mono text-sm text-zinc-500">Level {l.number}</span>
              {l.title}
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{l.summary}</p>
            {mods.length > 0 ? (
              <ul className="grid gap-3 sm:grid-cols-2">
                {mods.map((m) => (
                  <li key={m.slug}>
                    <Link href={`/path/${l.slug}/${m.slug}`} className="block rounded-lg border border-zinc-200 p-4 hover:border-sky-600 dark:border-zinc-800">
                      <span className="font-mono text-xs text-zinc-500">Module {m.number}</span>
                      <p className="font-medium">{m.title}</p>
                      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{m.summary}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm italic text-zinc-500">Coming soon.</p>
            )}
          </section>
        );
      })}
    </div>
  );
}
