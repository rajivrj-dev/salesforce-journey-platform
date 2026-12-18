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
import { streakFrom, type Streak } from "@/lib/streak";
import type { Catalog } from "@/lib/catalog-data";

const NO_STREAK: Streak = { current: 0, best: 0, activeToday: false, week: Array(7).fill(false), frozenWeek: Array(7).fill(false) };

const GUEST_KEY = "sfj-progress-v1";

type AuthConfig = { enabled: boolean; providers: ("google" | "github")[] };

type Standing = { position: number | null; learners: number };

/**
 * `times`: when each completion happened (ISO), for the daily streak.
 * `frozen`: days a streak freeze covered; `freezes`: freezes held now.
 */
type Snapshot = { done: string[]; times?: Record<string, string>; frozen?: string[]; freezes?: number } & Standing;

type Times = Record<string, string>;

/**
 * Completion times kept in this browser: { [activityId]: ISO time }. Guests' only record;
 * kept after sign-in too, so a guest's streak survives the merge (the server stamps merged
 * completions with the sign-in time).
 */
const TIMES_KEY = "sfj-activity-v1";

function readLocalTimes(cat: Catalog): Times {
  try {
    const v = JSON.parse(localStorage.getItem(TIMES_KEY) ?? "{}");
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v).filter(([k, t]) => isKnownActivity(k, cat) && typeof t === "string")) as Times;
  } catch {
    return {};
  }
}
const writeLocalTimes = (t: Times) => localStorage.setItem(TIMES_KEY, JSON.stringify(t));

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

function readGuest(cat: Catalog): string[] {
  let ids: unknown[] = [];
  try {
    const v = JSON.parse(localStorage.getItem(GUEST_KEY) ?? "[]");
    if (Array.isArray(v)) ids = v;
  } catch {
    /* ignore corrupt storage */
  }
  const legacy = readLegacy();
  const merged = [...new Set([...ids, ...legacy])].filter((x): x is string => typeof x === "string" && isKnownActivity(x, cat));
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
    // The browser's time zone (never a timestamp), so streak days and reminder times are the learner's own.
    headers: { "x-time-zone": Intl.DateTimeFormat().resolvedOptions().timeZone, ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`progress ${res.status}`);
  return (await res.json()) as Snapshot;
}

function useProgressState(cat: Catalog, catalogReady: boolean) {
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const [authConfig, setAuthConfig] = useState<AuthConfig | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [times, setTimes] = useState<Times>({});
  const [standing, setStanding] = useState<Standing | null>(null);
  const [ice, setIce] = useState<{ frozen: string[]; freezes: number | null }>({ frozen: [], freezes: null });
  const [loaded, setLoaded] = useState(false);
  const userId = session?.user.id ?? null;

  const applySnapshot = useCallback((snap: Snapshot) => {
    setDone(snap.done);
    // Times from this browser win: they are the real ones for merged guest progress.
    setTimes({ ...snap.times, ...readLocalTimes(cat) });
    setStanding({ position: snap.position, learners: snap.learners });
    setIce({ frozen: snap.frozen ?? [], freezes: snap.freezes ?? null });
  }, [cat]);

  useEffect(() => {
    fetch("/api/auth-config")
      .then((r) => r.json())
      .then(setAuthConfig)
      .catch(() => setAuthConfig({ enabled: false, providers: [] }));
  }, []);

  // Load progress: from the server when signed in (merging any guest progress first), else from this browser.
  // Waits for the catalog, which decides which stored ids are real.
  useEffect(() => {
    if (sessionPending || !catalogReady) return;
    let cancelled = false;
    (async () => {
      if (!userId) {
        if (!cancelled) {
          setDone(readGuest(cat));
          setTimes(readLocalTimes(cat));
          setStanding(null);
          setIce({ frozen: [], freezes: null });
          setLoaded(true);
        }
        return;
      }
      try {
        const guest = readGuest(cat);
        const snap = guest.length ? await api("POST", { ids: guest }) : await api("GET");
        if (guest.length) writeGuest([]);
        if (!cancelled) applySnapshot(snap);
      } catch {
        if (!cancelled) {
          setDone(readGuest(cat));
          setTimes(readLocalTimes(cat));
        }
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, sessionPending, catalogReady, applySnapshot, cat]);

  /** Re-read server progress, e.g. after an exam pass the server recorded. */
  const refresh = useCallback(async () => {
    if (!userId) return;
    try {
      applySnapshot(await api("GET"));
    } catch {
      /* re-syncs on next load */
    }
  }, [userId, applySnapshot]);

  const apply = useCallback(
    async (next: string[], call: () => Promise<Snapshot>) => {
      setDone(next); // optimistic
      if (!userId) {
        writeGuest(next);
        return;
      }
      try {
        applySnapshot(await call());
      } catch {
        /* keep optimistic state; it re-syncs on next load */
      }
    },
    [userId, applySnapshot],
  );

  const markDone = useCallback(
    // kind is accepted for API compatibility; it is derived from the id.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    (id: ActivityId | string, _kind?: ActivityKind) => {
      if (!isKnownActivity(id, cat) || done.includes(id)) return;
      if (!userId) {
        const next = { ...readLocalTimes(cat), [id]: new Date().toISOString() };
        writeLocalTimes(next);
        setTimes(next);
      } else {
        setTimes((t) => ({ ...t, [id]: new Date().toISOString() }));
      }
      void apply([...done, id], () => api("POST", { ids: [id] }));
    },
    [done, apply, userId, cat],
  );

  const markUndone = useCallback(
    (id: ActivityId | string) => {
      if (!done.includes(id)) return;
      const local = readLocalTimes(cat);
      if (id in local) {
        delete local[id];
        writeLocalTimes(local);
      }
      setTimes((t) => {
        const { [id]: _gone, ...rest } = t; // eslint-disable-line @typescript-eslint/no-unused-vars
        return rest;
      });
      void apply(
        done.filter((d) => d !== id),
        () => api("DELETE", { id }),
      );
    },
    [done, apply, cat],
  );

  return useMemo(() => {
    const set = new Set(done);
    const xp = totalXp(set);
    const badges = allBadges.map((b) => ({ ...b, value: b.progress(set, cat) }));
    return {
      /** The course catalog (lessons, deep dives, ...) as the server read it from the database. */
      catalog: cat,
      loaded,
      signedIn: Boolean(userId),
      user: session?.user
        ? { id: session.user.id, name: session.user.name, email: session.user.email, image: session.user.image ?? null }
        : null,
      authConfig,
      done,
      xp,
      ...rankFor(xp, set),
      // Only once loaded: reading the clock during prerender isn't allowed (and would be wrong).
      streak: loaded ? streakFrom(done.map((id) => times[id]).filter(Boolean), new Date(), ice.frozen) : NO_STREAK,
      /** Streak freezes held (signed-in learners only; null for guests). */
      freezes: ice.freezes,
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
  }, [cat, done, times, ice, loaded, userId, session, authConfig, standing, markDone, markUndone, refresh]);
}

export type Progress = ReturnType<typeof useProgressState>;

const ProgressContext = createContext<Progress | null>(null);

const EMPTY_CATALOG: Catalog = { modules: [], deepDives: [], warRooms: [], decisions: [], scenarioSets: [], labs: [], retired: [], retiredLevels: {} };

/**
 * The course catalog comes from the database through /api/catalog, once per page load. It is retried
 * until it arrives: progress isn't loaded (and completions aren't recorded) without it.
 */
function useCatalog(): Catalog | null {
  const [cat, setCat] = useState<Catalog | null>(null);
  useEffect(() => {
    let cancelled = false;
    const load = (attempt: number) =>
      fetch("/api/catalog")
        .then((r) => (r.ok ? (r.json() as Promise<Catalog>) : Promise.reject(new Error(`catalog ${r.status}`))))
        .then((c) => !cancelled && setCat(c))
        .catch(() => !cancelled && setTimeout(() => load(attempt + 1), Math.min(30_000, 2000 * attempt)));
    load(1);
    return () => {
      cancelled = true;
    };
  }, []);
  return cat;
}

export function ProgressProvider({ children }: { children: ReactNode }) {
  const cat = useCatalog();
  const value = useProgressState(cat ?? EMPTY_CATALOG, cat !== null);
  return <ProgressContext value={value}>{children}</ProgressContext>;
}

/** XP, rank, badges and global position for the current learner (guest progress lives in this browser). */
export function useProgress(): Progress {
  const ctx = use(ProgressContext);
  if (!ctx) throw new Error("useProgress must be used inside <ProgressProvider>");
  return ctx;
}
