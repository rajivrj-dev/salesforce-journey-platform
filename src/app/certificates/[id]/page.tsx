import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { LogoMark } from "@/components/logo-mark";
import { LogoLoader } from "@/components/logo-loader";
import { isDbConfigured } from "@/db";
import { publicCertificate, type PublicCertificate } from "@/lib/certificate-store";
import { PrintButton } from "./print-button";

export const metadata: Metadata = {
  title: "Certificate verification",
  // Public so employers can check it, but kept out of search results: it carries a name and a score.
  robots: { index: false, follow: false },
};

/** Certificates live in the database, so this route has no prebuilt pages. */
export const instant = false;

const ISSUER = "Salesforce Journey";

function siteOrigin() {
  const url = process.env.BETTER_AUTH_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://sfjourney.vercel.app");
  return url.replace(/\/+$/, "");
}

/** LinkedIn's "Add to profile" link, pre-filled with this certificate. */
function linkedInUrl(c: PublicCertificate, verifyUrl: string) {
  const issued = new Date(c.issuedAt);
  const q = new URLSearchParams({
    startTask: "CERTIFICATION_NAME",
    name: `Level ${c.levelNumber}: ${c.levelTitle}`,
    organizationName: ISSUER,
    issueYear: String(issued.getUTCFullYear()),
    issueMonth: String(issued.getUTCMonth() + 1),
    certUrl: verifyUrl,
    certId: c.id,
  });
  return `https://www.linkedin.com/profile/add?${q}`;
}

const long = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export default function CertificatePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LogoLoader size="section" className="min-h-96" />}>
      <Certificate params={params} />
    </Suspense>
  );
}

async function Certificate({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  if (!isDbConfigured()) notFound();
  const { id } = await params;
  const c = await publicCertificate(id);
  if (!c) notFound();
  const verifyUrl = `${siteOrigin()}/certificates/${c.id}`;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <p
        role="status"
        className={`print:hidden flex items-center gap-2 rounded-2xl p-4 text-sm font-medium ${c.valid ? "bg-green-50 text-green-900" : "bg-red-50 text-red-800"}`}
      >
        <span aria-hidden>{c.valid ? "✓" : "✕"}</span>
        {c.valid
          ? `Verified: this certificate was issued by ${ISSUER} to ${c.name} on ${long(c.issuedAt)}.`
          : "Revoked: the exam result behind this certificate was withdrawn after an integrity review. It is no longer valid."}
      </p>

      <article
        aria-label="Certificate"
        className={`relative overflow-hidden rounded-[2rem] border-[10px] border-double border-gold-400 bg-white px-6 py-12 text-center shadow-xl shadow-ink-900/5 sm:px-16 print:shadow-none ${c.valid ? "" : "opacity-60 grayscale"}`}
      >
        <div aria-hidden className="absolute -left-20 -top-20 h-64 w-64 rounded-full bg-brand-100/60 blur-3xl" />
        <div aria-hidden className="absolute -bottom-24 -right-16 h-64 w-64 rounded-full bg-gold-100 blur-3xl" />
        <div className="relative">
          <div className="flex items-center justify-center gap-2.5">
            <LogoMark />
            <span className="font-display text-lg font-semibold text-ink-900">{ISSUER}</span>
          </div>
          <p className="mt-10 text-xs font-semibold uppercase tracking-[0.35em] text-gold-600">Certificate of achievement</p>
          <p className="mt-6 text-sm text-ink-500">This certifies that</p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-ink-900 sm:text-5xl">{c.name}</h1>
          <p className="mx-auto mt-6 max-w-xl text-ink-700">
            passed the proctored Level {c.levelNumber} exam
            {c.scorePct !== null ? ` with a score of ${c.scorePct}%` : ""}, demonstrating the skills of
          </p>
          <p className="mt-3 font-display text-2xl font-semibold text-brand-700 sm:text-3xl">
            Level {c.levelNumber}: {c.levelTitle}
          </p>
          <dl className="mx-auto mt-12 grid max-w-2xl gap-6 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs uppercase tracking-wider text-ink-500">Exam passed</dt>
              <dd className="mt-1 font-medium text-ink-900">{c.passedAt ? long(c.passedAt) : "—"}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-ink-500">Issued</dt>
              <dd className="mt-1 font-medium text-ink-900">{long(c.issuedAt)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-ink-500">Certificate id</dt>
              <dd className="mt-1 font-mono font-medium text-ink-900">{c.id}</dd>
            </div>
          </dl>
          <p className="mt-10 break-all text-xs text-ink-500">Verify at {verifyUrl}</p>
          <p className="mx-auto mt-3 max-w-xl text-[11px] leading-relaxed text-ink-500">
            Issued by an independent learning platform. Not a Salesforce certification, and not affiliated with or endorsed by Salesforce, Inc.
          </p>
        </div>
      </article>

      {c.valid && (
        <div className="flex flex-wrap items-center justify-center gap-3 print:hidden">
          <a
            href={linkedInUrl(c, verifyUrl)}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-[#0a66c2] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#004182]"
          >
            Add to LinkedIn
          </a>
          <PrintButton />
          <Link href="/certificates" className="rounded-full border border-ink-200 px-5 py-2.5 text-sm font-semibold text-ink-700 hover:border-brand-500 hover:text-brand-700">
            All certificates
          </Link>
        </div>
      )}
    </div>
  );
}
