"use client";

import { useEffect } from "react";

const TARGETS = "a[href], button:not(:disabled), [role='button'], [role='menuitem'], summary, label:has(input)";

/**
 * Gives every click a small physical answer: a soft ring that blooms from the pointer.
 * One document listener covers the whole site, so no component needs changing.
 * Rings live in a fixed layer, so they never affect layout or get clipped.
 * Skipped entirely for people who ask for reduced motion.
 */
export function ClickEffects() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    function onDown(e: PointerEvent) {
      if (reduce.matches || e.button !== 0) return;
      const el = (e.target as Element | null)?.closest?.(TARGETS);
      if (!el || el.closest("[data-no-ripple]")) return;
      const ring = document.createElement("span");
      ring.className = "click-ring";
      ring.style.left = `${e.clientX}px`;
      ring.style.top = `${e.clientY}px`;
      // Gold for primary (filled) controls, brand blue elsewhere.
      if (el.matches("[class*='bg-brand-6'], [class*='bg-brand-7'], [class*='bg-ink-9']")) ring.classList.add("is-gold");
      document.body.appendChild(ring);
      ring.addEventListener("animationend", () => ring.remove(), { once: true });
    }
    document.addEventListener("pointerdown", onDown, { passive: true });
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);
  return null;
}
