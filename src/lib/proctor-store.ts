import "server-only";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import {
  EVENT_LABELS,
  HEARTBEAT_GAP_MS,
  HEARTBEAT_MS,
  MAX_STRIKES,
  STRIKE_DEDUPE_MS,
  severityOf,
  type ProctorEventType,
  type ProctorState,
} from "@/lib/proctor-rules";

const { proctorSession, proctorEvent } = schema;

export type ProctorKind = "exam" | "gauntlet";
type Kind = ProctorKind;
type SessionRow = typeof proctorSession.$inferSelect;
/** The pool or a transaction on it. */
type Db = ReturnType<typeof getDb> | Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

/** Most events a session stores; past it only strikes are kept, so a script can't fill the table. */
const MAX_STORED_EVENTS = 400;
/** Most events accepted in one request. */
const MAX_BATCH = 25;

export const sessionId = (kind: Kind, refId: string) => `${kind}:${refId}`;

export type IncomingEvent = { type: string; detail?: unknown };

/** Keeps only short scalar details, so the browser can't store arbitrary blobs. */
function cleanDetail(detail: unknown): Record<string, string | number | boolean> | null {
  if (!detail || typeof detail !== "object" || Array.isArray(detail)) return null;
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(detail).slice(0, 8)) {
    const key = k.slice(0, 40);
    if (typeof v === "string") out[key] = v.slice(0, 200);
    else if (typeof v === "number" && Number.isFinite(v)) out[key] = v;
    else if (typeof v === "boolean") out[key] = v;
  }
  return Object.keys(out).length ? out : null;
}

const stateOf = (s: SessionRow): ProctorState => ({
  status: s.status,
  strikes: s.strikes,
  maxStrikes: MAX_STRIKES,
  endReason: s.endReason,
});

async function lock(db: Db, id: string) {
  await db.execute(sql`select pg_advisory_xact_lock(hashtext(${`proctor:${id}`}))`);
}

/**
 * Serialises everything that changes one attempt's proctoring (events, submit, expiry, begin).
 * Call inside a transaction; the lock is held until it ends and may be taken again in it.
 */
export const lockSession = (db: Db, kind: Kind, refId: string) => lock(db, sessionId(kind, refId));

export async function sessionState(db: Db, kind: Kind, refId: string) {
  const s = await load(db, sessionId(kind, refId));
  return s ? stateOf(s) : null;
}

async function load(db: Db, id: string) {
  const [s] = await db.select().from(proctorSession).where(eq(proctorSession.id, id));
  return s;
}

/**
 * Applies a batch of browser events to a session. Must run inside a transaction holding the
 * session lock. Returns the new state and whether this batch ended the attempt.
 */
async function apply(db: Db, s: SessionRow, events: IncomingEvent[], now = new Date()) {
  let { strikes, flags, heartbeats, lastStrike, lastStrikeAt, events: stored } = s;
  let endReason: string | null = null;
  const rows: (typeof proctorEvent.$inferInsert)[] = [];
  const add = (type: string, severity: string, detail: Record<string, string | number | boolean> | null) => {
    if (severity !== "strike" && stored >= MAX_STORED_EVENTS) return;
    stored++;
    rows.push({ sessionId: s.id, type, severity, detail, at: now });
  };

  // A long silence before this batch means the page stopped reporting (closed, frozen or scripted).
  const silentMs = now.getTime() - s.lastSeenAt.getTime();
  if (silentMs > HEARTBEAT_GAP_MS) {
    flags++;
    add("heartbeat_gap", "flag", { seconds: Math.round(silentMs / 1000) });
  }

  for (const e of events.slice(0, MAX_BATCH)) {
    if (typeof e?.type !== "string") continue;
    const severity = severityOf(e.type);
    // Server-only types can't be sent by the browser.
    if (!severity || e.type === "begin" || e.type === "heartbeat_gap" || e.type === "missing_heartbeats") continue;
    if (e.type === "heartbeat") {
      heartbeats++;
      continue;
    }
    const detail = cleanDetail(e.detail);
    if (severity === "strike") {
      // One action (alt-tab) fires blur, visibilitychange and fullscreenchange together: count it once.
      const recent = lastStrikeAt && now.getTime() - lastStrikeAt.getTime() < STRIKE_DEDUPE_MS;
      // Reopening after a counted "left the page" is the same incident.
      const sameIncident = e.type === "resumed" && lastStrike === "page_left";
      if (recent || sameIncident) {
        add(e.type, "info", detail);
        // Remember a reload so the "resumed" after it isn't a second strike, but only once.
        if (e.type === "page_left") lastStrike = "page_left";
        else if (sameIncident) lastStrike = "resumed";
        continue;
      }
      strikes++;
      lastStrike = e.type;
      lastStrikeAt = now;
      add(e.type, "strike", detail);
      if (strikes >= MAX_STRIKES) {
        endReason = EVENT_LABELS[e.type as ProctorEventType];
        break;
      }
    } else {
      if (severity === "flag") flags++;
      add(e.type, severity, detail);
    }
  }

  if (rows.length) await db.insert(proctorEvent).values(rows);
  const terminated = endReason !== null;
  const [updated] = await db
    .update(proctorSession)
    .set({
      strikes,
      flags,
      heartbeats,
      events: stored,
      lastStrike,
      lastStrikeAt,
      lastSeenAt: now,
      ...(terminated ? { status: "terminated" as const, endedAt: now, endReason } : {}),
    })
    .where(eq(proctorSession.id, s.id))
    .returning();
  return { state: stateOf(updated), terminated };
}

/**
 * Starts proctoring for an attempt, or resumes it. Resuming an active session (reload, second
 * tab, came back after closing) is a strike, so it can end the attempt.
 */
export async function beginSession(
  db: Db,
  kind: Kind,
  refId: string,
  userId: string,
  detail: unknown,
): Promise<{ state: ProctorState; resumed: boolean; terminated: boolean }> {
  const id = sessionId(kind, refId);
  await lock(db, id);
  const existing = await load(db, id);
  if (!existing) {
    const [s] = await db.insert(proctorSession).values({ id, kind, refId, userId, events: 1 }).returning();
    await db.insert(proctorEvent).values({ sessionId: id, type: "begin", severity: "info", detail: cleanDetail(detail) });
    return { state: stateOf(s), resumed: false, terminated: false };
  }
  if (existing.userId !== userId) throw new Error("Proctor session belongs to another user");
  if (existing.status !== "active") return { state: stateOf(existing), resumed: true, terminated: existing.status === "terminated" };
  const r = await apply(db, existing, [{ type: "resumed", detail }]);
  return { ...r, resumed: true };
}

/** Records browser events for an open session. Returns null when there is no session. */
export async function recordEvents(db: Db, kind: Kind, refId: string, userId: string, events: IncomingEvent[]) {
  const id = sessionId(kind, refId);
  await lock(db, id);
  const s = await load(db, id);
  if (!s || s.userId !== userId) return null;
  if (s.status !== "active") return { state: stateOf(s), terminated: false };
  return apply(db, s, events);
}

/** Ends a session when the attempt is submitted or expires. Too few check-ins for the time spent is flagged. */
export async function finishSession(db: Db, kind: Kind, refId: string, now = new Date()) {
  const id = sessionId(kind, refId);
  await lock(db, id);
  const s = await load(db, id);
  if (!s || s.status !== "active") return s ? stateOf(s) : null;
  let flags = s.flags;
  const extra: (typeof proctorEvent.$inferInsert)[] = [];
  const elapsed = now.getTime() - s.startedAt.getTime();
  const expected = Math.floor(elapsed / HEARTBEAT_MS);
  if (expected >= 4 && s.heartbeats < expected / 2) {
    flags++;
    extra.push({ sessionId: id, type: "missing_heartbeats", severity: "flag", detail: { expected, received: s.heartbeats }, at: now });
  }
  const silentMs = now.getTime() - s.lastSeenAt.getTime();
  if (silentMs > HEARTBEAT_GAP_MS) {
    flags++;
    extra.push({ sessionId: id, type: "heartbeat_gap", severity: "flag", detail: { seconds: Math.round(silentMs / 1000) }, at: now });
  }
  if (extra.length) await db.insert(proctorEvent).values(extra);
  const status = flags > 0 || s.strikes > 0 ? "flagged" : "clean";
  const [updated] = await db
    .update(proctorSession)
    .set({ flags, status, endedAt: now, events: s.events + extra.length })
    .where(eq(proctorSession.id, id))
    .returning();
  return stateOf(updated);
}

export async function sessionsFor(db: Db, kind: Kind, refIds: string[]) {
  if (!refIds.length) return new Map<string, SessionRow>();
  const rows = await db
    .select()
    .from(proctorSession)
    .where(and(eq(proctorSession.kind, kind), inArray(proctorSession.refId, refIds)));
  return new Map(rows.map((r) => [r.refId, r]));
}

/* Admin review */

export type ReviewListItem = {
  id: string;
  kind: Kind;
  refId: string;
  /** The exam level, for exam sessions. */
  refLevel: string | null;
  /** The trial slug, for Gauntlet sessions. */
  refTrial: string | null;
  userName: string;
  userEmail: string;
  status: SessionRow["status"];
  strikes: number;
  flags: number;
  startedAt: string;
  endReason: string | null;
  review: SessionRow["review"];
  reviewedAt: string | null;
};

/** Flagged and terminated sessions, not yet reviewed first. */
export async function reviewQueue(filter: "open" | "reviewed" | "all" = "open", limit = 100): Promise<ReviewListItem[]> {
  const db = getDb();
  const where = and(
    inArray(proctorSession.status, ["flagged", "terminated"]),
    filter === "open" ? isNull(proctorSession.reviewedAt) : filter === "reviewed" ? sql`${proctorSession.reviewedAt} is not null` : undefined,
  );
  const rows = await db
    .select({ s: proctorSession, name: schema.user.name, email: schema.user.email, level: schema.examAttempt.level, trial: schema.gauntletAttempt.trial })
    .from(proctorSession)
    .innerJoin(schema.user, eq(schema.user.id, proctorSession.userId))
    .leftJoin(schema.examAttempt, and(eq(proctorSession.kind, "exam"), eq(schema.examAttempt.id, proctorSession.refId)))
    .leftJoin(schema.gauntletAttempt, and(eq(proctorSession.kind, "gauntlet"), eq(schema.gauntletAttempt.id, proctorSession.refId)))
    .where(where)
    .orderBy(desc(proctorSession.startedAt))
    .limit(limit);
  return rows.map(({ s, name, email, level, trial }) => ({
    id: s.id,
    kind: s.kind,
    refId: s.refId,
    refLevel: level,
    refTrial: trial,
    userName: name,
    userEmail: email,
    status: s.status,
    strikes: s.strikes,
    flags: s.flags,
    startedAt: s.startedAt.toISOString(),
    endReason: s.endReason,
    review: s.review,
    reviewedAt: s.reviewedAt?.toISOString() ?? null,
  }));
}

export async function openReviewCount() {
  const [r] = await getDb()
    .select({ n: sql<number>`count(*)::int` })
    .from(proctorSession)
    .where(and(inArray(proctorSession.status, ["flagged", "terminated"]), isNull(proctorSession.reviewedAt)));
  return r?.n ?? 0;
}

export async function sessionDetail(id: string) {
  const db = getDb();
  const [row] = await db
    .select({ s: proctorSession, name: schema.user.name, email: schema.user.email, attempt: schema.examAttempt, gauntlet: schema.gauntletAttempt })
    .from(proctorSession)
    .innerJoin(schema.user, eq(schema.user.id, proctorSession.userId))
    .leftJoin(schema.examAttempt, and(eq(proctorSession.kind, "exam"), eq(schema.examAttempt.id, proctorSession.refId)))
    .leftJoin(schema.gauntletAttempt, and(eq(proctorSession.kind, "gauntlet"), eq(schema.gauntletAttempt.id, proctorSession.refId)))
    .where(eq(proctorSession.id, id));
  if (!row) return null;
  const events = await db
    .select()
    .from(proctorEvent)
    .where(and(eq(proctorEvent.sessionId, id), sql`${proctorEvent.type} <> 'heartbeat'`))
    .orderBy(asc(proctorEvent.at), asc(proctorEvent.id))
    .limit(MAX_STORED_EVENTS);
  return { session: row.s, userName: row.name, userEmail: row.email, attempt: row.attempt, gauntlet: row.gauntlet, events };
}

/** Records an admin's decision. The caller applies what it means for the attempt. */
export async function markReviewed(db: Db, id: string, review: NonNullable<SessionRow["review"]>, adminId: string, note: string) {
  const [s] = await db
    .update(proctorSession)
    .set({ review, reviewedBy: adminId, reviewedAt: new Date(), reviewNote: note.slice(0, 500) || null })
    .where(eq(proctorSession.id, id))
    .returning();
  return s;
}
