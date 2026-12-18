"use client";

import { useCallback, useEffect, useState } from "react";
import type { PlanStatus } from "@/lib/billing-rules";

export type Plan = PlanStatus & { signedIn: boolean };

// One request per page load, shared by every component that asks.
let cached: Promise<Plan> | null = null;

const load = () =>
  (cached ??= fetch("/api/billing/status")
    .then((r) => (r.ok ? (r.json() as Promise<Plan>) : Promise.reject(new Error("status"))))
    .catch((e) => {
      cached = null;
      throw e;
    }));

/** The visitor's plan, or null while loading. On error, treats everything as open (the server still checks). */
export function usePlan() {
  const [plan, setPlan] = useState<Plan | null>(null);
  useEffect(() => {
    let live = true;
    load().then(
      (p) => live && setPlan(p),
      () => live && setPlan({ signedIn: false, billing: false, pro: true, source: "open", until: null, subscription: null }),
    );
    return () => {
      live = false;
    };
  }, []);
  /** Use after a purchase or cancellation. */
  const update = useCallback((p: Plan) => {
    cached = Promise.resolve(p);
    setPlan(p);
  }, []);
  return { plan, update };
}

/** True when the visitor should see a Pro lock: billing is live and they don't have Pro. */
export const showsLock = (plan: Plan | null) => Boolean(plan?.billing && !plan.pro);
