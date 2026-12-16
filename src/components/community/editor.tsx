"use client";

import { useId, useState } from "react";
import { Markdown } from "./markdown";

/** Markdown textarea with a Write / Preview switch. Code fences (```apex) render as code blocks. */
export function Editor({
  value,
  onChange,
  placeholder,
  rows = 8,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
  label: string;
}) {
  const [preview, setPreview] = useState(false);
  const id = useId();
  return (
    <div className="overflow-hidden rounded-lg border border-ink-200 bg-white focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
      <div className="flex items-center justify-between border-b border-ink-100 bg-ink-50/60 px-2 py-1">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <div className="flex gap-1 text-xs" role="tablist">
          {(["Write", "Preview"] as const).map((t) => {
            const on = (t === "Preview") === preview;
            return (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setPreview(t === "Preview")}
                className={`rounded px-2.5 py-1 font-medium ${on ? "bg-white text-ink-900 shadow-sm" : "text-ink-500 hover:text-ink-900"}`}
              >
                {t}
              </button>
            );
          })}
        </div>
        <span className="text-[11px] text-ink-500">Markdown · ```apex for code</span>
      </div>
      {preview ? (
        <div className="min-h-32 px-4 py-3">{value.trim() ? <Markdown>{value}</Markdown> : <p className="text-sm text-ink-500">Nothing to preview yet.</p>}</div>
      ) : (
        <textarea
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={rows}
          placeholder={placeholder}
          className="block w-full resize-y px-4 py-3 font-mono text-[13px] leading-relaxed outline-none placeholder:font-sans placeholder:text-ink-500/70"
        />
      )}
    </div>
  );
}
