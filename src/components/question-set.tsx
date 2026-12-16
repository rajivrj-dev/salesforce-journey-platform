"use client";

import { Fragment, useState, type ReactNode } from "react";
import { banks, type BankName, type Question } from "@/content/question-bank";

/** Renders `code` and **bold** inside a line of scenario text. */
function inline(text: string): ReactNode[] {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`")) return <code key={i}>{part.slice(1, -1)}</code>;
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

function QuestionCard({ q, index, onAnswer }: { q: Question; index: number; onAnswer: (correct: boolean) => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const answered = picked !== null;
  const gotIt = answered && q.choices[picked].correct;

  return (
    <section className="not-prose rounded-2xl border border-ink-100 bg-white p-5 shadow-sm dark:border-zinc-800 sm:p-6">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-ink-500">Question {index + 1}</span>
        {q.topics.map((t) => (
          <span key={t} className="rounded-full bg-ink-50 px-2 py-0.5 text-ink-700">
            {t}
          </span>
        ))}
      </div>
      <h3 className="mt-2 text-lg font-semibold text-ink-900">{q.title}</h3>
      <div className="mt-2 space-y-2 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
        {q.scenario.split(/\n\n+/).map((para, i) => (
          <p key={i}>{inline(para)}</p>
        ))}
      </div>
      {q.code && (
        <pre className="mt-3 overflow-x-auto rounded-lg bg-ink-900 p-4 text-xs leading-relaxed text-ink-50">
          <code>{q.code.source}</code>
        </pre>
      )}
      <p className="mt-4 font-semibold">{q.prompt}</p>
      <ul className="mt-3 space-y-2">
        {q.choices.map((c, i) => {
          const style = !answered
            ? "border-ink-100 bg-white hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md dark:border-zinc-700"
            : c.correct
              ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40"
              : picked === i
                ? "border-red-400 bg-red-50 dark:bg-red-950/40"
                : "border-ink-100 bg-white opacity-80 dark:border-zinc-700";
          return (
            <li key={c.label}>
              <button
                type="button"
                disabled={answered}
                onClick={() => {
                  setPicked(i);
                  onAnswer(c.correct);
                }}
                className={`w-full rounded-md border-2 p-3 text-left text-sm transition ${style}`}
              >
                <span className="font-medium">
                  {String.fromCharCode(65 + i)}. {c.label}
                </span>
                {answered && (
                  <span className="mt-1 block text-zinc-700 dark:text-zinc-300">
                    <span className="text-xs font-semibold uppercase tracking-wide">
                      {c.correct ? "Best answer" : "Not the answer"}
                      {picked === i ? " (your choice)" : ""}
                    </span>
                    <span className="mt-1 block">{c.explanation}</span>
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {answered && (
        <p className={`mt-4 rounded-lg p-3 text-sm ${gotIt ? "bg-emerald-50 text-emerald-950" : "bg-amber-50 text-amber-950"}`}>
          <span className="font-semibold">{gotIt ? "Correct. " : "Remember: "}</span>
          {q.takeaway}
        </p>
      )}
    </section>
  );
}

/** A scored set of questions from the shared question bank. Usage in MDX: <QuestionSet bank="admin-beginner" /> */
export function QuestionSet({ bank }: { bank: BankName }) {
  const questions = banks[bank];
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const done = Object.keys(answers).length;
  const score = Object.values(answers).filter(Boolean).length;

  return (
    <div className="not-prose my-8 space-y-6">
      <div className="sticky top-2 z-10 flex items-center justify-between rounded-full border border-ink-100 bg-white/90 px-4 py-2 text-sm shadow-sm backdrop-blur dark:border-zinc-800">
        <span>
          Answered <strong>{done}</strong> of {questions.length}
        </span>
        <span>
          Score <strong>{score}</strong>
          {done === questions.length && ` · ${Math.round((100 * score) / questions.length)}%`}
        </span>
      </div>
      {questions.map((q, i) => (
        <QuestionCard key={q.id} q={q} index={i} onAnswer={(correct) => setAnswers((a) => (q.id in a ? a : { ...a, [q.id]: correct }))} />
      ))}
    </div>
  );
}
