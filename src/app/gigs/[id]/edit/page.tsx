import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { GigForm } from "@/components/gigs/gig-form";
import { isDbConfigured } from "@/db";
import { currentUserId } from "@/lib/auth";
import { getGig } from "@/lib/gig-store";
import { LogoLoader } from "@/components/logo-loader";

export const metadata: Metadata = { title: "Edit gig" };

/** Gigs live in the database, so this route has no prebuilt pages. */
export const instant = false;

export default function EditGigPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LogoLoader size="section" />}>
      <Edit params={params} />
    </Suspense>
  );
}

async function Edit({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const viewerId = await currentUserId();
  if (!isDbConfigured() || !viewerId) notFound();
  const { id } = await params;
  const g = await getGig(id, viewerId);
  if (!g || (!g.viewer.isOwner && !g.viewer.isAdmin)) notFound();
  const { title, description, skills, size, budgetType, budgetMin, budgetMax, location } = g;
  return <GigForm gigId={id} initial={{ title, description, skills, size, budgetType, budgetMin, budgetMax, location }} />;
}
