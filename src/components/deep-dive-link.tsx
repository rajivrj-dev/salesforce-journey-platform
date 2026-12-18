import Link from "next/link";
import { getCatalog } from "@/lib/catalog";

/** A card-style button from a lesson to its in-depth page. Usage in MDX: <DeepDive slug="apex-oop-abstract-vs-interface" /> */
export async function DeepDive({ slug, label }: { slug: string; label?: string }) {
  const d = (await getCatalog()).deepDives.find((x) => x.slug === slug);
  if (!d) return null;
  return (
    <Link
      href={`/deep-dive/${d.slug}`}
      className="not-prose group my-6 flex items-center gap-4 rounded-2xl border border-brand-200 bg-gradient-to-r from-brand-50 to-white p-4 no-underline shadow-sm transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md"
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-600 text-white shadow-sm transition group-hover:scale-105" aria-hidden>
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5M11 8v6M8 11h6" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold uppercase tracking-wider text-brand-600">{label ?? "Deep dive"} · {d.minutes} min</span>
        <span className="block font-semibold text-ink-900">{d.title}</span>
        <span className="block truncate text-sm text-ink-500">{d.summary}</span>
      </span>
      <span aria-hidden className="text-brand-600 transition group-hover:translate-x-1">→</span>
    </Link>
  );
}
