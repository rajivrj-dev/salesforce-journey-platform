import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { courseBody } from "@/lib/library";
import { StoredMdx } from "@/lib/mdx-content";
import { DetailShell } from "@/components/detail-shell";
import { scenarioSets } from "@/content/registry";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return scenarioSets.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: scenarioSets.find((item) => item.slug === slug)?.title };
}

export default async function DetailPage({ params }: Props) {
  const { slug } = await params;
  const item = scenarioSets.find((i) => i.slug === slug);
  if (!item) notFound();
  const body = await courseBody("scenario", item.slug);
  return (
    <DetailShell kind="scenario" id={`scenario:${item.slug}`} back={{ href: "/scenarios", label: "Scenario Questions" }} eyebrow={`${item.difficulty} scenario set`} title={item.title} summary={item.summary}>
      <StoredMdx source={body} />
    </DetailShell>
  );
}
