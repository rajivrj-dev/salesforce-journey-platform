import type { Metadata } from "next";
import { Suspense } from "react";
import TrialRunner from "./trial-runner";
import { LogoLoader } from "@/components/logo-loader";

export const metadata: Metadata = { title: "Gauntlet trial" };

/** One Gauntlet attempt: /gauntlet/attempt?id=... Runs the proctored stages, or shows the outcome. */
export default function TrialAttemptPage() {
  return (
    <Suspense fallback={<LogoLoader size="section" className="min-h-96" />}>
      <TrialRunner />
    </Suspense>
  );
}
