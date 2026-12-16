"use client";

import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

export function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!inView || !ref.current) return;
    if (reduce) {
      ref.current.textContent = String(to);
      return;
    }
    const c = animate(0, to, { duration: 1.2, ease: "easeOut", onUpdate: (v) => ref.current && (ref.current.textContent = String(Math.round(v))) });
    return () => c.stop();
  }, [inView, to, reduce]);
  return <span ref={ref}>{to}</span>;
}
