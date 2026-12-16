import { CodeBlock, RichText } from "@/components/exams/rich-text";
import type { LabEvidence } from "@/content/labs/types";

/** One piece of evidence: code, ordered steps (a Flow or a trace), a table or a note. */
export function Evidence({ item, index }: { item: LabEvidence; index: number }) {
  return (
    <figure className="space-y-2">
      <figcaption className="text-sm font-semibold text-ink-900">
        <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-ink-900 text-[11px] text-white">{index + 1}</span>
        {item.title}
      </figcaption>
      {item.kind === "code" && (
        <>
          <CodeBlock code={{ lang: item.lang, source: item.source }} />
          {item.note && <p className="text-xs text-ink-500">{item.note}</p>}
        </>
      )}
      {item.kind === "steps" && (
        <ol className="space-y-1.5 rounded-xl border border-ink-100 bg-ink-50/60 p-4 font-mono text-[13px] leading-6 text-ink-900">
          {item.steps.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="select-none text-ink-500">{String(i + 1).padStart(2, "0")}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      )}
      {item.kind === "table" && (
        <div className="overflow-x-auto rounded-xl border border-ink-100">
          <table className="w-full text-left text-sm">
            <thead className="bg-ink-50 text-xs uppercase tracking-wide text-ink-500">
              <tr>
                {item.columns.map((c) => (
                  <th key={c} className="px-3 py-2 font-semibold">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100 bg-white">
              {item.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j} className="px-3 py-2 align-top text-ink-900">
                      {cell || <span className="text-ink-200">empty</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {item.kind === "text" && <RichText text={item.body} className="rounded-xl border border-ink-100 bg-white p-4 text-sm leading-relaxed text-ink-700" />}
    </figure>
  );
}
