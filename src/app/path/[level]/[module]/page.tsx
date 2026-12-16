import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import FocusMode from "@/components/focus-mode";
import { getLevel, modules } from "@/content/registry";

type Props = { params: Promise<{ level: string; module: string }> };

const find = (level: string, slug: string) => modules.find((m) => m.level === level && m.slug === slug);

export function generateStaticParams() {
  return modules.map((m) => ({ level: m.level, module: m.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { level, module } = await params;
  return { title: find(level, module)?.title };
}

export default async function ModulePage({ params }: Props) {
  const { level, module } = await params;
  const mod = find(level, module);
  const lvl = getLevel(level);
  if (!mod || !lvl) notFound();
  const { default: Body } = await import(`@/content/modules/${mod.slug}.mdx`);
  return (
    <article className="focus-article space-y-6">
      <FocusMode />
      <Link href="/path" className="text-sm text-sky-700 hover:underline dark:text-sky-400">
        Level {lvl.number}: {lvl.title}
      </Link>
      <header>
        <p className="font-mono text-xs text-zinc-500">Module {mod.number}</p>
        <h1 className="text-3xl font-bold tracking-tight">{mod.title}</h1>
        <p className="mt-2 text-zinc-600 dark:text-zinc-400">{mod.summary}</p>
      </header>
      <div className="prose prose-zinc max-w-none dark:prose-invert">
        <Body />
      </div>
    </article>
  );
}
