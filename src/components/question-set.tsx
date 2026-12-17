import { Suspense } from "react";
import { connection } from "next/server";
import { practiceQuestions } from "@/lib/question-store";
import { QuestionSetClient } from "@/components/question-set-client";
import { LogoLoader } from "@/components/logo-loader";

/**
 * A scored set of practice questions from the question bank (database, managed at /admin/questions).
 * Usage in MDX: <QuestionSet bank="admin-beginner" />. Practice answers are shown in the browser,
 * so only practice banks render here, never exam banks.
 */
export function QuestionSet({ bank }: { bank: string }) {
  return (
    <Suspense fallback={<LogoLoader size="section" className="min-h-96" />}>
      <Loaded bank={bank} />
    </Suspense>
  );
}

async function Loaded({ bank }: { bank: string }) {
  await connection(); // published questions change from the admin page, so read per request (cached in memory)
  const questions = await practiceQuestions(bank);
  if (!questions.length) return <p className="not-prose my-8 text-ink-500">No questions in this set yet.</p>;
  return <QuestionSetClient questions={questions} />;
}
