import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { errors } from "@/content/registry";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return errors.map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: errors.find((e) => e.slug === slug)?.code };
}

export default async function ErrorPage({ params }: Props) {
  const { slug } = await params;
  const entry = errors.find((e) => e.slug === slug);
  if (!entry) notFound();
  const { default: Body } = await import(`@/content/errors/${entry.slug}.mdx`);
  return (
    <article className="space-y-6">
      <Link href="/errors" className="text-sm text-sky-700 hover:underline dark:text-sky-400">
        Error Encyclopedia
      </Link>
      <header>
        <p className="text-xs text-zinc-500">{entry.category}</p>
        <h1 className="break-words font-mono text-2xl font-bold">{entry.code}</h1>
        <p className="mt-2 text-zinc-600 dark:text-zinc-400">{entry.summary}</p>
      </header>
      <div className="prose prose-zinc max-w-none dark:prose-invert">
        <Body />
      </div>
    </article>
  );
}
