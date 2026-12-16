"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * Branching or sequence diagrams written in Mermaid syntax. Mermaid loads only when a diagram is on the page.
 * Usage in MDX: <Mermaid caption="Order of execution" chart={`flowchart TD\n A[Save] --> B{Valid?}`} />
 */
export function Mermaid({ chart, caption }: { chart: string; caption?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const mermaid = (await import("mermaid")).default;
      mermaid.initialize({
        startOnLoad: false,
        theme: "base",
        fontFamily: "var(--font-geist-sans), system-ui, sans-serif",
        themeVariables: {
          primaryColor: "#eef4ff",
          primaryBorderColor: "#3b6cf5",
          primaryTextColor: "#0f1b33",
          lineColor: "#4a5d82",
          secondaryColor: "#fdf2d3",
          tertiaryColor: "#f2f5fb",
          fontSize: "14px",
        },
      });
      try {
        const { svg } = await mermaid.render(`m${id}`, chart.trim());
        if (!cancelled && ref.current) ref.current.innerHTML = svg;
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Diagram failed to render");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [chart, id]);

  return (
    <figure className="not-prose my-8 overflow-x-auto rounded-2xl border border-ink-100 bg-white p-5 shadow-sm">
      {error ? (
        <pre className="whitespace-pre-wrap text-xs text-red-700">{error}</pre>
      ) : (
        <div ref={ref} role="img" aria-label={caption ?? "Diagram"} className="flex min-h-24 justify-center [&_svg]:max-w-full" />
      )}
      {caption && <figcaption className="mt-3 text-center text-xs text-ink-500">{caption}</figcaption>}
    </figure>
  );
}
