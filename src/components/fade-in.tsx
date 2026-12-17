import type { CSSProperties, ReactNode } from "react";

/**
 * Fades and lifts its children in as they scroll on screen. Pure CSS (globals.css, "Fade-in"),
 * so the content is painted with the HTML instead of waiting for JavaScript, which kept
 * the home page's headline hidden for seconds on slow phones.
 */
export function FadeIn({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <div className={`fade-in ${className}`} style={delay ? ({ "--fade-delay": `${Math.round(delay * 1000)}ms` } as CSSProperties) : undefined}>
      {children}
    </div>
  );
}
