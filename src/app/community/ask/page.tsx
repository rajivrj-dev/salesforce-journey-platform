import type { Metadata } from "next";
import { Suspense } from "react";
import AskForm from "./ask-form";

export const metadata: Metadata = { title: "Ask the community" };

export default function AskPage() {
  return (
    <Suspense>
      <AskForm />
    </Suspense>
  );
}
