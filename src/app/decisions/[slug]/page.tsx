import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { courseBody } from "@/lib/library";
import { StoredMdx } from "@/lib/mdx-content";
import { DetailShell } from "@/components/detail-shell";
import { getCatalog } from "@/lib/catalog";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const { decisions } = await getCatalog();
  // An empty list fails the build: a placeholder renders the not-found page.
  return decisions.length ? decisions.map((item) => ({ slug: item.slug })) : [{ slug: "unknown" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { decisions } = await getCatalog();
  return { title: decisions.find((item) => item.slug === slug)?.title };
}

export default async function DetailPage({ params }: Props) {
  const { slug } = await params;
  const { decisions } = await getCatalog();
  const item = decisions.find((i) => i.slug === slug);
  if (!item) notFound();
  const body = await courseBody("decision", item.slug);
  return (
    <DetailShell kind="decision" id={`decision:${item.slug}`} back={{ href: "/decisions", label: "Design Decisions" }}  title={item.title} summary={item.summary}>
      <StoredMdx source={body} />
    </DetailShell>
  );
}
