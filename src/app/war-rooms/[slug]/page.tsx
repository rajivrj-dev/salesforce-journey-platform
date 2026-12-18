import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { courseBody } from "@/lib/library";
import { StoredMdx } from "@/lib/mdx-content";
import { DetailShell } from "@/components/detail-shell";
import { getCatalog } from "@/lib/catalog";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const { warRooms } = await getCatalog();
  // An empty list fails the build: a placeholder renders the not-found page.
  return warRooms.length ? warRooms.map((item) => ({ slug: item.slug })) : [{ slug: "unknown" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { warRooms } = await getCatalog();
  return { title: warRooms.find((item) => item.slug === slug)?.title };
}

export default async function DetailPage({ params }: Props) {
  const { slug } = await params;
  const { warRooms } = await getCatalog();
  const item = warRooms.find((i) => i.slug === slug);
  if (!item) notFound();
  const body = await courseBody("war-room", item.slug);
  return (
    <DetailShell kind="war-room" id={`war-room:${item.slug}`} back={{ href: "/war-rooms", label: "War Rooms" }} eyebrow={`War room ${item.number}`} title={item.title} summary={item.summary}>
      <StoredMdx source={body} />
    </DetailShell>
  );
}
