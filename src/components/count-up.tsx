"use client";

import { useEffect, useRef } from "react";
import { tween } from "@/lib/tween";

/** Counts up to `to` the first time it scrolls into view. */
export function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let stop = () => {};
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      stop = tween(0, to, 1200, (v) => (el.textContent = String(Math.round(v))));
    });
    io.observe(el);
    return () => {
      io.disconnect();
      stop();
    };
  }, [to]);
  return <span ref={ref}>{to}</span>;
}
