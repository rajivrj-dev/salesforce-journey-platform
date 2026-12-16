import type { Metadata } from "next";
import AttemptRunner from "./attempt-runner";

export const metadata: Metadata = { title: "Exam" };

export default function AttemptPage() {
  return <AttemptRunner />;
}
