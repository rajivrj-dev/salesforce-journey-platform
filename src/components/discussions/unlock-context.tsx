"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";

type Unlock = (choice: number) => void;

const UnlockContext = createContext<Unlock | null>(null);

/**
 * Wraps a war room or decision page. When the learner picks an answer in its ChoiceQuiz,
 * the pick is recorded on the server (if signed in) and the discussion below re-renders unlocked.
 */
export function DiscussionUnlockProvider({ discussionRef, children }: { discussionRef: string; children: ReactNode }) {
  const router = useRouter();
  const unlock = useCallback<Unlock>(
    (choice) => {
      fetch("/api/discussions/unlock", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ref: discussionRef, choice }),
      })
        .then((r) => r.ok && router.refresh())
        .catch(() => {});
    },
    [discussionRef, router],
  );
  const value = useMemo(() => unlock, [unlock]);
  return <UnlockContext.Provider value={value}>{children}</UnlockContext.Provider>;
}

/** The unlock function for the page, or null outside a discussion page. */
export const useDiscussionUnlock = () => useContext(UnlockContext);
