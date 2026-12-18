"use client";

/** Opens the browser's print dialog, where "Save as PDF" gives a downloadable copy. */
export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="rounded-full border border-ink-200 px-5 py-2.5 text-sm font-semibold text-ink-700 hover:border-brand-500 hover:text-brand-700">
      Download PDF
    </button>
  );
}
