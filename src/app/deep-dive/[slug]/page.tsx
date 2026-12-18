import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { courseBody } from "@/lib/library";
import { StoredMdx } from "@/lib/mdx-content";
import { getLevel } from "@/content/registry";
import { getCatalog } from "@/lib/catalog";
import { CompleteButton } from "@/components/complete-button";
import FocusMode from "@/components/focus-mode";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const { deepDives } = await getCatalog();
  // An empty list fails the build: a placeholder renders the not-found page.
  return deepDives.length ? deepDives.map((d) => ({ slug: d.slug })) : [{ slug: "unknown" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const d = (await getCatalog()).deepDives.find((x) => x.slug === slug);
  return { title: d ? `Deep dive: ${d.title}` : undefined, description: d?.summary };
}

export default async function DeepDivePage({ params }: Props) {
  const { slug } = await params;
  const { deepDives, modules } = await getCatalog();
  const d = deepDives.find((x) => x.slug === slug);
  if (!d) notFound();
  const lvl = getLevel(d.level);
  const mod = modules.find((m) => m.slug === d.module);
  const body = await courseBody("deep-dive", d.slug);
  const related = deepDives.filter((x) => x.slug !== d.slug && (x.module === d.module || x.tags.some((t) => d.tags.includes(t)))).slice(0, 4);

  return (
    <article className="focus-article space-y-8">
      <FocusMode />
      <nav className="flex flex-wrap items-center gap-2 text-sm text-ink-500" aria-label="Breadcrumb">
        <Link href="/path" className="hover:text-brand-700">Courses</Link>
        {lvl && <span aria-hidden>/</span>}
        {lvl && <span>Level {lvl.number}: {lvl.title}</span>}
        {mod && <span aria-hidden>/</span>}
        {mod && <Link href={`/path/${mod.level}/${mod.slug}`} className="hover:text-brand-700">{mod.title}</Link>}
      </nav>

      <header className="relative overflow-hidden rounded-3xl border border-brand-100 bg-gradient-to-br from-brand-50 via-white to-gold-100/40 p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-600">Deep dive · {d.minutes} min</p>
        <h1 className="mt-2 max-w-2xl text-3xl font-semibold text-ink-900 sm:text-4xl">{d.title}</h1>
        <p className="mt-3 max-w-2xl text-ink-500">{d.summary}</p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {d.tags.map((t) => (
            <li key={t} className="rounded-full bg-white px-3 py-1 text-xs font-medium text-ink-700 ring-1 ring-ink-100">{t}</li>
          ))}
        </ul>
        <svg aria-hidden viewBox="0 0 200 200" className="absolute -right-10 -top-10 h-56 w-56 text-brand-200/60">
          <circle cx="100" cy="100" r="60" fill="none" stroke="currentColor" strokeWidth="2" />
          <circle cx="100" cy="100" r="90" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="4 6" />
          <circle cx="160" cy="100" r="6" fill="currentColor" />
        </svg>
      </header>

      <div className="prose prose-slate max-w-none prose-headings:text-ink-900 prose-a:text-brand-700">
        <StoredMdx source={body} />
      </div>

      <CompleteButton id={`deep-dive:${d.slug}`} kind="deep-dive" label="I understand this" />

      {related.length > 0 && (
        <section>
          <h2 className="text-xl font-semibold text-ink-900">Related deep dives</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {related.map((r) => (
              <li key={r.slug}>
                <Link href={`/deep-dive/${r.slug}`} className="block rounded-xl border border-ink-100 bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md">
                  <p className="font-medium text-ink-900">{r.title}</p>
                  <p className="mt-1 text-sm text-ink-500">{r.summary}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
