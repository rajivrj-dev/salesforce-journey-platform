/**
 * The Salesforce Journey mark: a rising career line ending at a gold milestone.
 * Pure SVG + CSS (see the "Logo mark" block in globals.css), so it works in
 * server components and costs no JavaScript.
 *
 * - `idle`: the line redraws and the milestone hops when its link is hovered,
 *   and it plays the loading loop while a page change is in flight
 *   (html[data-navigating], set by RouteProgress).
 * - `loading`: always plays the loading loop (used by LogoLoader).
 */
// Keep in sync with offset-path for .logo-runner in globals.css.
const JOURNEY_PATH = "M7 23 L13 16 L18 19 L25 9";

export function LogoMark({ className = "h-8 w-8", mode = "idle" }: { className?: string; mode?: "idle" | "loading" }) {
  return (
    <svg viewBox="0 0 32 32" className={`logo-mark ${mode === "loading" ? "is-loading" : ""} ${className}`} aria-hidden>
      <rect width="32" height="32" rx="9" fill="#1b41b8" />
      <path d={JOURNEY_PATH} pathLength={1} fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path className="logo-line" d={JOURNEY_PATH} pathLength={1} fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle className="logo-runner" r="2.1" fill="#fff" />
      <circle className="logo-glow" cx="25" cy="9" r="3" fill="#f2b544" />
      <circle className="logo-dot" cx="25" cy="9" r="3" fill="#f2b544" />
    </svg>
  );
}
