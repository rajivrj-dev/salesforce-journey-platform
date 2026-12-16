import CompleteButton from "@/components/complete-button";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { warRooms } from "@/content/registry";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return warRooms.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: warRooms.find((item) => item.slug === slug)?.title };
}

export default async function DetailPage({ params }: Props) {
  const { slug } = await params;
  const item = warRooms.find((i) => i.slug === slug);
  if (!item) notFound();
  const { default: Body } = await import(`@/content/war-rooms/${item.slug}.mdx`);
  return (
    <article className="space-y-6">
      <Link href="/war-rooms" className="text-sm text-sky-700 hover:underline dark:text-sky-400">
        War Rooms
      </Link>
      <header>
        <h1 className="text-3xl font-bold tracking-tight">{item.title}</h1>
        <p className="mt-2 text-zinc-600 dark:text-zinc-400">{item.summary}</p>
      </header>
      <div className="prose prose-zinc max-w-none dark:prose-invert">
        <Body />
      </div>
      <CompleteButton id={`war-room:${item.slug}`} />
    </article>
  );
}
