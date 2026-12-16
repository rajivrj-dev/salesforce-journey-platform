import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DetailShell } from "@/components/detail-shell";
import { incidents } from "@/content/registry";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return incidents.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: incidents.find((item) => item.slug === slug)?.title };
}

export default async function DetailPage({ params }: Props) {
  const { slug } = await params;
  const item = incidents.find((i) => i.slug === slug);
  if (!item) notFound();
  const { default: Body } = await import(`@/content/incidents/${item.slug}.mdx`);
  const eyebrow = item.kind === "Real public event" ? `Real incident · ${item.org} · ${item.when}` : `Illustrative incident · ${item.org}`;
  return (
    // Incidents reuse the war-room kind so completing one counts like a war room, with no gamification changes.
    <DetailShell kind="war-room" id={`war-room:incident-${item.slug}`} back={{ href: "/incidents", label: "Incident Library" }} eyebrow={eyebrow} title={item.title} summary={item.summary}>
      <Body />
    </DetailShell>
  );
}
