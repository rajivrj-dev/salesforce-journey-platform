import type { Metadata } from "next";
import ExamsOverview from "./exams-overview";

export const metadata: Metadata = { title: "Level exams" };

export default function ExamsPage() {
  return <ExamsOverview />;
}
