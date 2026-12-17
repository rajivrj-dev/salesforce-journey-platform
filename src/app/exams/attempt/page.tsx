import type { Metadata } from "next";
import { Suspense } from "react";
import AttemptRunner from "./attempt-runner";
import { LogoLoader } from "@/components/logo-loader";

export const metadata: Metadata = { title: "Exam" };

/** One exam attempt: /exams/attempt?id=... Runs the timed exam, or shows the graded review. */
export default function AttemptPage() {
  return (
    <Suspense fallback={<LogoLoader size="section" className="min-h-96" />}>
      <AttemptRunner />
    </Suspense>
  );
}
