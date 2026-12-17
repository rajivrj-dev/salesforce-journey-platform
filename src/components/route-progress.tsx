"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";

type Phase = "idle" | "running" | "done";

/* Programmatic navigations and refreshes in flight (see src/lib/use-app-router.ts). */
let inFlight = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l));

/** Marks a router push/refresh as running until the returned function is called. */
export function trackNavigation() {
  inFlight++;
  emit();
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    inFlight--;
    emit();
  };
}

/** True when a click on this anchor will make the App Router change page. */
function isPageChange(a: HTMLAnchorElement, e: MouseEvent): boolean {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return false;
  const url = new URL(a.href, location.href);
  const norm = (p: string) => p.replace(/\/+$/, "") || "/";
  return url.origin === location.origin && norm(url.pathname) !== norm(location.pathname);
}

/**
 * A slim brand-to-gold bar along the top of the window while a page change is in flight.
 * It also sets html[data-navigating] so the header logo plays its loading loop.
 * Starts on any same-site link click (so no Link needs changing) and finishes when the path changes,
 * and also runs while a useAppRouter() push or refresh is in flight (e.g. after saving a form).
 */
export function RouteProgress() {
  const pathname = usePathname();
  const [phase, setPhase] = useState<Phase>("idle");
  const [lastPath, setLastPath] = useState(pathname);
  const busy = useSyncExternalStore(subscribe, () => inFlight > 0, () => false);
  const [wasBusy, setWasBusy] = useState(false);
  // The new page has rendered: finish the bar (adjusting state during render, no extra effect pass).
  if (pathname !== lastPath) {
    setLastPath(pathname);
    if (phase === "running" && !busy) setPhase("done");
  }
  // A router push or refresh started or finished.
  if (busy !== wasBusy) {
    setWasBusy(busy);
    if (busy) setPhase("running");
    else if (phase === "running") setPhase("done");
  }

  useEffect(() => {
    let safety: ReturnType<typeof setTimeout> | undefined;
    function onClick(e: MouseEvent) {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement) || !isPageChange(a, e)) return;
      setPhase("running");
      clearTimeout(safety);
      // Never leave the bar hanging (e.g. a server redirect straight back to this page).
      safety = setTimeout(() => setPhase((p) => (p === "running" ? "done" : p)), 5000);
    }
    // Capture phase: <Link> cancels the native click itself before a bubbling listener would see it.
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      clearTimeout(safety);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (phase === "running") root.dataset.navigating = "";
    else delete root.dataset.navigating;
    if (phase !== "done") return;
    const t = setTimeout(() => setPhase("idle"), 450);
    return () => clearTimeout(t);
  }, [phase]);

  if (phase === "idle") return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px]">
      <div className={`route-bar h-full ${phase === "done" ? "is-done" : ""}`} />
    </div>
  );
}
