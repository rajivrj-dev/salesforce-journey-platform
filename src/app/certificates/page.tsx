import type { Metadata } from "next";
import { CertificatesView } from "./certificates-view";

export const metadata: Metadata = { title: "Your certificates" };

/** The member's level certificates: held ones with their verify links, and ones they can buy. */
export default function CertificatesPage() {
  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-600">Verified certificates</p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-ink-900">Your certificates</h1>
        <p className="mt-3 max-w-2xl text-ink-500">
          Each certificate stands for a level exam you passed under proctoring. It carries your name, score and a public link anyone can open to check it&apos;s real.
        </p>
      </header>
      <CertificatesView />
    </div>
  );
}
