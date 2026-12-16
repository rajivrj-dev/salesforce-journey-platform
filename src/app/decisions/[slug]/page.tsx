import CompleteButton from "@/components/complete-button";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { decisions } from "@/content/registry";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return decisions.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: decisions.find((item) => item.slug === slug)?.title };
}

export default async function DetailPage({ params }: Props) {
  const { slug } = await params;
  const item = decisions.find((i) => i.slug === slug);
  if (!item) notFound();
  const { default: Body } = await import(`@/content/decisions/${item.slug}.mdx`);
  return (
    <article className="space-y-6">
      <Link href="/decisions" className="text-sm text-sky-700 hover:underline dark:text-sky-400">
        Design Decisions
      </Link>
      <header>
        <h1 className="text-3xl font-bold tracking-tight">{item.title}</h1>
        <p className="mt-2 text-zinc-600 dark:text-zinc-400">{item.summary}</p>
      </header>
      <div className="prose prose-zinc max-w-none dark:prose-invert">
        <Body />
      </div>
      <CompleteButton id={`decision:${item.slug}`} />
    </article>
  );
}
