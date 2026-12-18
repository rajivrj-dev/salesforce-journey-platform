import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getError, listErrors } from "@/lib/library";
import { StoredMdx } from "@/lib/mdx-content";

type Props = { params: Promise<{ slug: string }> };

/** Errors added later (from /admin/content or the daily job) render on first visit, then stay cached. */
export async function generateStaticParams() {
  const errors = await listErrors();
  return errors.length ? errors.map((e) => ({ slug: e.slug })) : [{ slug: "unknown" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const entry = await getError(slug);
  return { title: entry?.code, description: entry?.summary };
}

export default async function ErrorPage({ params }: Props) {
  const { slug } = await params;
  const entry = await getError(slug);
  if (!entry) notFound();
  return (
    <article className="space-y-6">
      <Link href="/errors" className="text-sm text-brand-700 hover:underline ">
        Error Encyclopedia
      </Link>
      <header>
        <p className="text-xs text-zinc-500">{entry.category}</p>
        <h1 className="break-words font-mono text-2xl font-bold">{entry.code}</h1>
        <p className="mt-2 text-ink-500 dark:text-zinc-400">{entry.summary}</p>
      </header>
      <div className="prose prose-zinc max-w-none dark:prose-invert">
        <StoredMdx source={entry.body} />
      </div>
    </article>
  );
}
