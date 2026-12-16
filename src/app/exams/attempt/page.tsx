import type { Metadata } from "next";
import { Suspense } from "react";
import AttemptRunner from "./attempt-runner";

export const metadata: Metadata = { title: "Exam" };

/** One exam attempt: /exams/attempt?id=... Runs the timed exam, or shows the graded review. */
export default function AttemptPage() {
  return (
    <Suspense fallback={<p className="text-ink-500">Loading exam…</p>}>
      <AttemptRunner />
    </Suspense>
  );
}
