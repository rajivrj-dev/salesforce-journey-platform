import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { courseBody } from "@/lib/library";
import { StoredMdx } from "@/lib/mdx-content";
import { getLevel } from "@/content/registry";
import { getCatalog } from "@/lib/catalog";
import { deepDivesForModule, type Catalog } from "@/lib/catalog-data";
import FocusMode from "@/components/focus-mode";
import { CompleteButton } from "@/components/complete-button";
import { DeepDive } from "@/components/deep-dive-link";

type Props = { params: Promise<{ level: string; module: string }> };

const find = (cat: Catalog, level: string, slug: string) => cat.modules.find((m) => m.level === level && m.slug === slug);

export async function generateStaticParams() {
  const { modules } = await getCatalog();
  // An empty list fails the build: a placeholder renders the not-found page.
  return modules.length ? modules.map((m) => ({ level: m.level, module: m.slug })) : [{ level: "fundamentals", module: "unknown" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { level, module } = await params;
  return { title: find(await getCatalog(), level, module)?.title };
}

export default async function ModulePage({ params }: Props) {
  const { level, module } = await params;
  const cat = await getCatalog();
  const mod = find(cat, level, module);
  const lvl = getLevel(level);
  if (!mod || !lvl) notFound();
  const body = await courseBody("module", mod.slug);
  const dives = deepDivesForModule(cat, mod.slug);
  const idx = cat.modules.indexOf(mod);
  const next = cat.modules[idx + 1];

  return (
    <article className="focus-article space-y-8">
      <FocusMode />
      <nav className="flex flex-wrap items-center gap-2 text-sm text-ink-500" aria-label="Breadcrumb">
        <Link href="/path" className="hover:text-brand-700">Courses</Link>
        <span aria-hidden>/</span>
        <span>Level {lvl.number}: {lvl.title}</span>
      </nav>

      <header className="relative overflow-hidden rounded-3xl bg-ink-900 p-8 text-white sm:p-10">
        <svg aria-hidden viewBox="0 0 300 300" className="absolute -right-16 -top-16 h-72 w-72 opacity-30">
          <circle cx="150" cy="150" r="100" fill="none" stroke="#3b6cf5" strokeWidth="2" />
          <circle cx="150" cy="150" r="140" fill="none" stroke="#f2b544" strokeWidth="1" strokeDasharray="4 8" />
          <circle cx="250" cy="150" r="8" fill="#f2b544" />
        </svg>
        <p className="relative text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">Module {mod.number} · Level {lvl.number}</p>
        <h1 className="relative mt-2 text-3xl font-semibold sm:text-4xl">{mod.title}</h1>
        <p className="relative mt-3 max-w-2xl text-ink-200">{mod.summary}</p>
        <div className="relative mt-5 flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-white/10 px-3 py-1">Concepts</span>
          <span className="rounded-full bg-white/10 px-3 py-1">Real scenario</span>
          <span className="rounded-full bg-white/10 px-3 py-1">Lab</span>
          <span className="rounded-full bg-white/10 px-3 py-1">Real bugs</span>
          <span className="rounded-full bg-white/10 px-3 py-1">Architect lesson</span>
        </div>
      </header>

      {dives.length > 0 && (
        <section aria-label="Deep dives in this module" className="rounded-2xl border border-ink-100 bg-white p-5">
          <p className="text-sm font-semibold text-ink-900">Go deeper on this module</p>
          <div className="-my-3">
            {dives.map((d) => (
              <DeepDive key={d.slug} slug={d.slug} />
            ))}
          </div>
        </section>
      )}

      <div className="prose prose-slate max-w-none prose-headings:text-ink-900 prose-a:text-brand-700">
        <StoredMdx source={body} />
      </div>

      <CompleteButton id={`module:${mod.slug}`} kind="module" />

      {next && (
        <Link href={`/path/${next.level}/${next.slug}`} className="group flex items-center justify-between rounded-2xl border border-ink-100 bg-white p-5 transition hover:border-brand-500 hover:shadow-md">
          <span>
            <span className="block text-xs font-semibold uppercase tracking-wider text-ink-500">Next module</span>
            <span className="block font-display text-lg font-semibold text-ink-900">{next.title}</span>
          </span>
          <span className="text-brand-700 transition group-hover:translate-x-1">→</span>
        </Link>
      )}
    </article>
  );
}
