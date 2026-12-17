import type { Metadata } from "next";
import { GigForm } from "@/components/gigs/gig-form";

export const metadata: Metadata = { title: "Post a gig" };

export default function NewGigPage() {
  return <GigForm />;
}
