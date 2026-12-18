import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { isDbConfigured } from "@/db";
import { isAdmin } from "@/lib/admin";
import { currentUserId } from "@/lib/auth";
import { adminList, contentSummaries, getAutoPublish } from "@/lib/content-store";
import { recentRuns } from "@/lib/daily-content";
import { isGeneratorConfigured } from "@/lib/question-generator";
import { LogoLoader } from "@/components/logo-loader";
import ContentAdmin from "./content-admin";

export const metadata: Metadata = { title: "Manage content", robots: { index: false } };

type Props = { searchParams: Promise<{ kind?: string; status?: string; q?: string }> };

export default function ContentAdminPage({ searchParams }: Props) {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Manage content</h1>
        <p className="mt-1 text-ink-500">
          Incidents, the Error Encyclopedia and the release notes on /updates, all stored in the database. Add, edit, publish and retire entries
          here, and see what the daily job added. Changes show on learner pages straight away. Questions are on{" "}
          <a href="/admin/questions" className="text-brand-700 underline">
            Manage questions
          </a>
          .
        </p>
      </header>
      <Suspense fallback={<LogoLoader size="section" />}>
        <Admin searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Admin({ searchParams }: Props) {
  await connection();
  if (!isDbConfigured() || !(await isAdmin(await currentUserId()))) notFound();
  const sp = await searchParams;
  const filter = { kind: sp.kind || undefined, status: sp.status || undefined, q: sp.q?.slice(0, 80) || undefined };
  const [entries, summaries, autoPublish, runs] = await Promise.all([adminList(filter), contentSummaries(), getAutoPublish(), recentRuns()]);
  return (
    <ContentAdmin
      entries={entries}
      summaries={summaries}
      filter={filter}
      autoPublish={autoPublish}
      runs={runs}
      daily={{ generator: isGeneratorConfigured(), cron: Boolean(process.env.CRON_SECRET) }}
    />
  );
}
