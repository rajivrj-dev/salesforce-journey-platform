import { Fragment } from "react";

/** Renders the small Markdown subset used in questions: paragraphs, `code` and **bold**. */
export function RichText({ text, className = "" }: { text: string; className?: string }) {
  return (
    <div className={`space-y-3 ${className}`}>
      {text
        .trim()
        .split(/\n\s*\n/)
        .map((para, i) => (
          <p key={i}>
            {para.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((part, j) =>
              part.startsWith("`") && part.endsWith("`") && part.length > 1 ? (
                <code key={j} className="rounded bg-ink-50 px-1 py-0.5 font-mono text-[0.9em] text-ink-900">
                  {part.slice(1, -1)}
                </code>
              ) : part.startsWith("**") && part.endsWith("**") && part.length > 3 ? (
                <strong key={j}>{part.slice(2, -2)}</strong>
              ) : (
                <Fragment key={j}>{part}</Fragment>
              ),
            )}
          </p>
        ))}
    </div>
  );
}

export function CodeBlock({ code }: { code: { lang: string; source: string } }) {
  return (
    <div className="overflow-hidden rounded-xl border border-ink-100">
      <div className="bg-ink-50 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-ink-500">{code.lang}</div>
      <pre className="overflow-x-auto bg-ink-900 p-4 text-[13px] leading-6 text-ink-50">
        <code>{code.source.trim()}</code>
      </pre>
    </div>
  );
}
