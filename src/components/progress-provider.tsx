"use client";

import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { authClient } from "@/lib/auth-client";
import {
  allBadges,
  isKnownActivity,
  rankFor,
  totalXp,
  type ActivityId,
  type ActivityKind,
  type Badge,
} from "@/lib/gamification";

const GUEST_KEY = "sfj-progress-v1";

type AuthConfig = { enabled: boolean; providers: ("google" | "github")[] };

type Standing = { position: number | null; learners: number };

/** Key used by the redesign's browser-only stand-in: { done: { [id]: { kind, at } } }. */
const LEGACY_KEY = "sjp-progress-v1";

function readLegacy(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? "null") as { done?: Record<string, unknown> } | null;
    return v?.done && typeof v.done === "object" ? Object.keys(v.done) : [];
  } catch {
    return [];
  }
}

function readGuest(): string[] {
  let ids: unknown[] = [];
  try {
    const v = JSON.parse(localStorage.getItem(GUEST_KEY) ?? "[]");
    if (Array.isArray(v)) ids = v;
  } catch {
    /* ignore corrupt storage */
  }
  const legacy = readLegacy();
  const merged = [...new Set([...ids, ...legacy])].filter((x): x is string => typeof x === "string" && isKnownActivity(x));
  if (legacy.length) {
    localStorage.setItem(GUEST_KEY, JSON.stringify(merged));
    localStorage.removeItem(LEGACY_KEY);
  }
  return merged;
}

const writeGuest = (ids: string[]) => localStorage.setItem(GUEST_KEY, JSON.stringify(ids));

async function api(method: "GET" | "POST" | "DELETE", body?: unknown) {
  const res = await fetch("/api/progress", {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`progress ${res.status}`);
  return (await res.json()) as { done: string[] } & Standing;
}

function useProgressState() {
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const [authConfig, setAuthConfig] = useState<AuthConfig | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [standing, setStanding] = useState<Standing | null>(null);
  const [loaded, setLoaded] = useState(false);
  const userId = session?.user.id ?? null;

  useEffect(() => {
    fetch("/api/auth-config")
      .then((r) => r.json())
      .then(setAuthConfig)
      .catch(() => setAuthConfig({ enabled: false, providers: [] }));
  }, []);

  // Load progress: from the server when signed in (merging any guest progress first), else from this browser.
  useEffect(() => {
    if (sessionPending) return;
    let cancelled = false;
    (async () => {
      if (!userId) {
        if (!cancelled) {
          setDone(readGuest());
          setStanding(null);
          setLoaded(true);
        }
        return;
      }
      try {
        const guest = readGuest();
        const snap = guest.length ? await api("POST", { ids: guest }) : await api("GET");
        if (guest.length) writeGuest([]);
        if (!cancelled) {
          setDone(snap.done);
          setStanding({ position: snap.position, learners: snap.learners });
        }
      } catch {
        if (!cancelled) setDone(readGuest());
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, sessionPending]);

  /** Re-read server progress, e.g. after an exam pass the server recorded. */
  const refresh = useCallback(async () => {
    if (!userId) return;
    try {
      const snap = await api("GET");
      setDone(snap.done);
      setStanding({ position: snap.position, learners: snap.learners });
    } catch {
      /* re-syncs on next load */
    }
  }, [userId]);

  const apply = useCallback(
    async (next: string[], call: () => Promise<{ done: string[] } & Standing>) => {
      setDone(next); // optimistic
      if (!userId) {
        writeGuest(next);
        return;
      }
      try {
        const snap = await call();
        setDone(snap.done);
        setStanding({ position: snap.position, learners: snap.learners });
      } catch {
        /* keep optimistic state; it re-syncs on next load */
      }
    },
    [userId],
  );

  const markDone = useCallback(
    // kind is accepted for API compatibility; it is derived from the id.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    (id: ActivityId | string, _kind?: ActivityKind) => {
      if (!isKnownActivity(id) || done.includes(id)) return;
      void apply([...done, id], () => api("POST", { ids: [id] }));
    },
    [done, apply],
  );

  const markUndone = useCallback(
    (id: ActivityId | string) => {
      if (!done.includes(id)) return;
      void apply(
        done.filter((d) => d !== id),
        () => api("DELETE", { id }),
      );
    },
    [done, apply],
  );

  return useMemo(() => {
    const set = new Set(done);
    const xp = totalXp(set);
    const badges = allBadges.map((b) => ({ ...b, value: b.progress(set) }));
    return {
      loaded,
      signedIn: Boolean(userId),
      user: session?.user ? { id: session.user.id, name: session.user.name, image: session.user.image ?? null } : null,
      authConfig,
      done,
      xp,
      ...rankFor(xp, set),
      isDone: (id: string) => set.has(id),
      count: (kind: ActivityKind) => done.filter((d) => d.startsWith(`${kind}:`)).length,
      badges: badges as (Badge & { value: number | null })[],
      earned: badges.filter((b) => b.value === 1),
      position: standing?.position ?? null,
      learners: standing?.learners ?? null,
      markDone,
      markUndone,
      refresh,
    };
  }, [done, loaded, userId, session, authConfig, standing, markDone, markUndone, refresh]);
}

export type Progress = ReturnType<typeof useProgressState>;

const ProgressContext = createContext<Progress | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const value = useProgressState();
  return <ProgressContext value={value}>{children}</ProgressContext>;
}

/** XP, rank, badges and global position for the current learner (guest progress lives in this browser). */
export function useProgress(): Progress {
  const ctx = use(ProgressContext);
  if (!ctx) throw new Error("useProgress must be used inside <ProgressProvider>");
  return ctx;
}
