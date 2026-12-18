import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DetailShell } from "@/components/detail-shell";
import { getIncident, listIncidents } from "@/lib/library";
import { StoredMdx } from "@/lib/mdx-content";

type Props = { params: Promise<{ slug: string }> };

/** Incidents added later (from /admin/content or the daily job) render on first visit, then stay cached. */
export async function generateStaticParams() {
  const incidents = await listIncidents();
  return incidents.length ? incidents.map((item) => ({ slug: item.slug })) : [{ slug: "unknown" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const item = await getIncident(slug);
  return { title: item?.title, description: item?.summary };
}

export default async function DetailPage({ params }: Props) {
  const { slug } = await params;
  const item = await getIncident(slug);
  if (!item) notFound();
  const eyebrow = item.kind === "Real public event" ? `Real incident · ${item.org} · ${item.when}` : `Illustrative incident · ${item.org}`;
  return (
    // Incidents reuse the war-room kind so completing one counts like a war room, with no gamification changes.
    <DetailShell kind="war-room" id={`war-room:incident-${item.slug}`} back={{ href: "/incidents", label: "Incident Library" }} eyebrow={eyebrow} title={item.title} summary={item.summary}>
      <StoredMdx source={item.body} />
    </DetailShell>
  );
}
