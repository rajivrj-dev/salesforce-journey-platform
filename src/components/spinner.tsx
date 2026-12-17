import type { ReactNode } from "react";

/**
 * The small, inline version of the logo loader: an arc in the text colour with the gold
 * milestone dot riding its tip. Sized to the text (1em), so it sits in any button or line.
 * Reduced motion holds it still (globals.css).
 */
export function Spinner({ className = "", label }: { className?: string; label?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`spinner h-[1em] w-[1em] shrink-0 ${className}`}
      {...(label ? { role: "status", "aria-label": label } : { "aria-hidden": true })}
    >
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <g className="spinner-arc">
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" pathLength={100} strokeDasharray="28 72" />
        <circle cx="10.3" cy="20.8" r="2.6" fill="#f2b544" />
      </g>
    </svg>
  );
}

/** A button label that shows the spinner beside it while the action is in flight. */
export function Pending({ when, children }: { when: boolean; children: ReactNode }) {
  return (
    <span className="inline-flex items-center justify-center gap-2" aria-live="polite">
      {when && <Spinner />}
      {children}
    </span>
  );
}
