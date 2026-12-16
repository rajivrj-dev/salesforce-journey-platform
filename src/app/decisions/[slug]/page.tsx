import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DetailShell } from "@/components/detail-shell";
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
    <DetailShell kind="decision" id={`decision:${item.slug}`} back={{ href: "/decisions", label: "Design Decisions" }}  title={item.title} summary={item.summary}>
      <Body />
    </DetailShell>
  );
}
