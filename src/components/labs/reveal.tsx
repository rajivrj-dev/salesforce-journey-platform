import "server-only";
import Link from "next/link";
import { CodeBlock, RichText } from "@/components/exams/rich-text";
import type { LabBody } from "@/content/labs/types";
import { XP } from "@/lib/gamification";
import type { LabAttemptView } from "@/lib/lab-store";

const verdictStyle = {
  best: { box: "border-emerald-500 bg-emerald-50", tag: "text-emerald-700", label: "Best answer" },
  possible: { box: "border-amber-400 bg-amber-50", tag: "text-amber-700", label: "Partly right" },
  wrong: { box: "border-ink-100 bg-white", tag: "text-red-700", label: "Not the answer" },
} as const;

/**
 * Server-rendered reveal. Only ever rendered for a member with a stored attempt,
 * so verdicts and explanations never reach anyone who hasn't submitted.
 */
export function LabReveal({ body, attempt, counts }: { body: LabBody; attempt: LabAttemptView; counts: number[] }) {
  const total = counts.reduce((a, b) => a + b, 0);
  const { reveal } = body;
  return (
    <div className="space-y-8">
      <section
        className={`rounded-2xl p-5 sm:p-6 ${attempt.correct ? "bg-emerald-600 text-white" : "bg-amber-50 text-amber-950 ring-1 ring-amber-200"}`}
        aria-live="polite"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.2em] opacity-80">Your diagnosis</p>
        <p className="mt-1 text-2xl font-semibold">{attempt.correct ? "You called it." : "Not quite. Here's what really breaks."}</p>
        <p className="mt-1 text-sm opacity-90">
          You chose {String.fromCharCode(65 + attempt.choice)}. +{XP.lab} XP for submitting.
          {total > 1 && ` ${Math.round((counts[body.options.findIndex((o) => o.verdict === "best")] / total) * 100)}% of ${total} members picked the best answer.`}
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink-900">{body.prompt}</h2>
        <ul className="space-y-2">
          {body.options.map((o, i) => {
            const s = verdictStyle[o.verdict];
            const share = total ? Math.round((counts[i] / total) * 100) : 0;
            return (
              <li key={i} className={`rounded-xl border-2 p-4 text-sm ${s.box}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-medium text-ink-900">
                    {String.fromCharCode(65 + i)}. {o.label}
                  </p>
                  {total > 0 && <span className="text-xs tabular-nums text-ink-500">{share}% chose this</span>}
                </div>
                <p className={`mt-2 text-xs font-semibold uppercase tracking-wide ${s.tag}`}>
                  {s.label}
                  {attempt.choice === i ? " · your choice" : ""}
                </p>
                <p className="mt-1 text-ink-700">{o.explanation}</p>
              </li>
            );
          })}
        </ul>
        {attempt.reasoning && (
          <div className="rounded-xl border border-dashed border-ink-200 p-4 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Your reasoning (only you see this)</p>
            <p className="mt-1 whitespace-pre-line text-ink-700">{attempt.reasoning}</p>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink-900">What breaks, and when</h2>
        <ul className="space-y-2">
          {reveal.whatBreaks.map((w, i) => (
            <li key={i} className="flex gap-3 rounded-xl bg-red-50/70 p-3 text-sm text-red-950">
              <span aria-hidden className="mt-0.5 text-red-500">▲</span>
              <RichText text={w} />
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink-900">Safer design</h2>
        <RichText text={reveal.saferDesign.summary} className="text-sm leading-relaxed text-ink-700" />
        {reveal.saferDesign.code && <CodeBlock code={reveal.saferDesign.code} />}
      </section>

      <section className="space-y-3 rounded-2xl border-l-4 border-indigo-300 bg-indigo-50 p-5">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-indigo-900">Architect trade-offs</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-indigo-950">
          {reveal.tradeoffs.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl bg-ink-900 p-5 text-white">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">Remember</p>
        <p className="mt-1 text-lg">{reveal.takeaway}</p>
      </section>

      {reveal.readNext?.length ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500">Read next</h2>
          <ul className="flex flex-wrap gap-2">
            {reveal.readNext.map((r) => (
              <li key={r.href}>
                <Link href={r.href} className="inline-block rounded-full border border-ink-100 bg-white px-3 py-1.5 text-sm text-brand-700 hover:border-brand-500">
                  {r.label} →
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
