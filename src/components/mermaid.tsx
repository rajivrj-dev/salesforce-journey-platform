"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Spinner } from "@/components/spinner";

/**
 * Branching or sequence diagrams written in Mermaid syntax. Mermaid is large (~450 KB), so it loads
 * only when a diagram is about to scroll into view, never during the first paint of a lesson.
 * Usage in MDX: <Mermaid caption="Order of execution" chart={`flowchart TD\n A[Save] --> B{Valid?}`} />
 */
export function Mermaid({ chart, caption }: { chart: string; caption?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const ref = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [near, setNear] = useState(false);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let idle = 0;
    const hasIdle = "requestIdleCallback" in window; // Older Safari lacks it.
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        // Let the lesson text paint and respond first; draw when the browser is idle (or within 1.5 s).
        idle = hasIdle ? requestIdleCallback(() => setNear(true), { timeout: 1500 }) : window.setTimeout(() => setNear(true), 200);
      },
      { rootMargin: "300px 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      if (hasIdle) cancelIdleCallback(idle);
      else clearTimeout(idle);
    };
  }, []);

  useEffect(() => {
    if (!near) return;
    let cancelled = false;
    (async () => {
      const mermaid = (await import("mermaid")).default;
      mermaid.initialize({
        securityLevel: "strict", // charts can come from the database: keep Mermaid sanitising its SVG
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
        if (!cancelled && ref.current) {
          ref.current.innerHTML = svg;
          setDrawn(true);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Diagram failed to render");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [chart, id, near]);

  return (
    <figure ref={box} className="not-prose my-8 overflow-x-auto rounded-2xl border border-ink-100 bg-white p-5 shadow-sm">
      {error ? (
        <pre className="whitespace-pre-wrap text-xs text-red-700">{error}</pre>
      ) : (
        <div className="relative">
          {!drawn && (
            <div className="flex min-h-40 items-center justify-center gap-2 text-sm text-ink-500">
              <Spinner className="text-brand-600" /> Drawing the diagram…
            </div>
          )}
          <div ref={ref} role="img" aria-label={caption ?? "Diagram"} className="flex justify-center [&_svg]:max-w-full" />
        </div>
      )}
      {caption && <figcaption className="mt-3 text-center text-xs text-ink-500">{caption}</figcaption>}
    </figure>
  );
}
