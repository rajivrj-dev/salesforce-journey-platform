import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { isDbConfigured } from "@/db";
import { isAdmin } from "@/lib/admin";
import { currentUserId } from "@/lib/auth";
import { examRules } from "@/lib/exam-rules";
import { isGeneratorConfigured, GENERATOR_MODEL } from "@/lib/question-generator";
import { adminList, bankSummaries } from "@/lib/question-store";
import QuestionAdmin from "./question-admin";
import { LogoLoader } from "@/components/logo-loader";

export const metadata: Metadata = { title: "Manage questions", robots: { index: false } };

type Props = { searchParams: Promise<{ bank?: string; status?: string; q?: string }> };

export default function QuestionsAdminPage({ searchParams }: Props) {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Manage questions</h1>
        <p className="mt-1 text-ink-500">
          Add, edit, publish and retire practice and exam questions, or draft new ones with AI. Generated questions start as drafts: nothing goes live until you publish it. Learner pages pick up changes within about 30 seconds.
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
  const filter = { bank: sp.bank || undefined, status: sp.status || undefined, q: sp.q?.slice(0, 80) || undefined };
  const [questions, summaries] = await Promise.all([adminList(filter), bankSummaries()]);
  return (
    <QuestionAdmin
      questions={questions}
      summaries={summaries}
      filter={filter}
      examSizes={Object.fromEntries(Object.entries(examRules).map(([level, r]) => [level, r.questions]))}
      generator={{ enabled: isGeneratorConfigured(), model: GENERATOR_MODEL }}
    />
  );
}
