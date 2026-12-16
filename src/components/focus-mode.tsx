"use client";

import { useEffect, useState } from "react";

/**
 * Focus mode for lessons: press F (or the button) to hide navigation, narrow the text
 * and show reading progress plus time left. Choice is remembered in localStorage.
 */
export default function FocusMode() {
  const [on, setOn] = useState(false);
  const [minutes, setMinutes] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // Restore the saved preference after hydration so server and client markup match.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (localStorage.getItem("focus-mode") === "1") setOn(true);
    // Estimate reading time from the article text (about 220 words a minute).
    const words = document.querySelector(".focus-article")?.textContent?.split(/\s+/).length ?? 0;
    setMinutes(Math.max(1, Math.round(words / 220)));
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (on) root.setAttribute("data-focus", "");
    else root.removeAttribute("data-focus");
    localStorage.setItem("focus-mode", on ? "1" : "0");
    return () => root.removeAttribute("data-focus");
  }, [on]);

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.min(1, window.scrollY / max) : 0);
    };
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, [contenteditable]")) return;
      if (e.key.toLowerCase() === "f" && !e.metaKey && !e.ctrlKey && !e.altKey) setOn((v) => !v);
      if (e.key === "Escape") setOn(false);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const left = Math.max(1, Math.round(minutes * (1 - progress)));

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-50 h-1 bg-transparent" aria-hidden>
        <div className="h-full origin-left bg-gradient-to-r from-sky-500 to-fuchsia-500 transition-transform duration-150" style={{ transform: `scaleX(${progress})` }} />
      </div>
      <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-full border border-zinc-200 bg-white/90 px-4 py-2 text-xs shadow-lg backdrop-blur dark:border-zinc-700 dark:bg-zinc-900/90">
        <span className="text-zinc-500" aria-live="polite">
          {progress > 0.98 ? "Finished" : minutes ? `${left} min left` : "Reading"}
        </span>
        <button
          onClick={() => setOn((v) => !v)}
          aria-pressed={on}
          className="rounded-full bg-sky-700 px-3 py-1 font-medium text-white hover:bg-sky-800"
          title="Toggle focus mode (F)"
        >
          {on ? "Exit focus" : "Focus mode"} <kbd className="ml-1 opacity-70">F</kbd>
        </button>
      </div>
    </>
  );
}
