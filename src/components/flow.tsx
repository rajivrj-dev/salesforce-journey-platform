"use client";

import { useReducedMotion } from "motion/react";
import * as m from "motion/react-m";

/**
 * An animated, linear flow diagram: steps draw in one after another when scrolled into view.
 * Usage in MDX: <Flow steps={["Request", "Validation rules", "Triggers", "Commit"]} caption="Save order" />
 */
export function Flow({
  steps,
  caption,
  direction = "horizontal",
}: {
  steps: string[];
  caption?: string;
  direction?: "horizontal" | "vertical";
}) {
  const reduce = useReducedMotion();
  const vertical = direction === "vertical";
  return (
    <figure className="not-prose my-8 rounded-2xl border border-ink-100 bg-white p-5 shadow-sm">
      <ol className={`flex ${vertical ? "flex-col items-stretch" : "flex-col items-stretch md:flex-row md:items-center"} gap-2`}>
        {steps.map((step, i) => (
          <m.li
            key={step + i}
            className={`flex ${vertical ? "flex-col" : "flex-col md:flex-row"} items-center gap-2 md:flex-1`}
            initial={reduce ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ delay: i * 0.12, duration: 0.35, ease: "easeOut" }}
          >
            <span className="flex w-full items-center gap-3 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2.5 text-sm font-medium text-ink-900">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-600 text-xs font-semibold text-white">{i + 1}</span>
              <span>{step}</span>
            </span>
            {i < steps.length - 1 && (
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className={`h-5 w-5 shrink-0 text-brand-500 ${vertical ? "rotate-90" : "rotate-90 md:rotate-0"}`}
              >
                <path d="M4 12h14m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </m.li>
        ))}
      </ol>
      {caption && <figcaption className="mt-3 text-center text-xs text-ink-500">{caption}</figcaption>}
    </figure>
  );
}
