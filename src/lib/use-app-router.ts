"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useTransition } from "react";
import { trackNavigation } from "@/components/route-progress";

/**
 * useRouter, but each push, replace or refresh runs in a transition, so:
 * - `pending` stays true until the new data has actually rendered (buttons keep their spinner
 *   instead of re-enabling over a stale page), and
 * - the top route bar and the header logo play while it happens, like a link click.
 */
export function useAppRouter() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  useEffect(() => (pending ? trackNavigation() : undefined), [pending]);
  return useMemo(
    () => ({
      pending,
      push: (href: string) => startTransition(() => router.push(href)),
      replace: (href: string) => startTransition(() => router.replace(href)),
      refresh: () => startTransition(() => router.refresh()),
      back: () => router.back(),
      prefetch: (href: string) => router.prefetch(href),
    }),
    [router, pending],
  );
}
