import "server-only";
import { and, asc, desc, eq, gt, inArray, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { isAdmin } from "@/lib/admin";
import { checkLinks, fail, lock, newId, pointsByUser, type Tx } from "@/lib/community-store";
import { FLAGS_TO_HIDE, LIMITS, findSecret } from "@/lib/community-rules";
import {
  cleanGig,
  cleanProposal,
  GIG_LIMITS,
  GIG_PAGE_SIZE,
  ownerMoves,
  type BudgetType,
  type GigSize,
  type ProposalStatus,
} from "@/lib/gig-rules";

const { gig, proposal, gigMessage, user, report } = schema;

const since = () => new Date(Date.now() - 24 * 60 * 60 * 1000);
const n = sql<number>`count(*)::int`;

async function loadGig(tx: Tx | ReturnType<typeof getDb>, id: string) {
  const [g] = await tx.select().from(gig).where(and(eq(gig.id, id), isNull(gig.deletedAt)));
  return g ?? fail(404, "That gig no longer exists.");
}

/* ---------- Gigs ---------- */

export async function createGig(userId: string, input: Record<string, unknown>) {
  const r = cleanGig(input);
  if (!r.ok) return fail(400, r.message);
  const v = r.value;
  const id = newId();
  await getDb().transaction(async (tx) => {
    await lock(tx, `gig:create:${userId}`);
    const [{ open }] = await tx.select({ open: n }).from(gig).where(and(eq(gig.ownerId, userId), eq(gig.status, "open"), isNull(gig.deletedAt)));
    if (open >= GIG_LIMITS.openGigs) fail(429, `You can have ${GIG_LIMITS.openGigs} open gigs at a time. Close one to post another.`);
    const [{ today }] = await tx.select({ today: n }).from(gig).where(and(eq(gig.ownerId, userId), gt(gig.createdAt, since())));
    if (today >= GIG_LIMITS.gigsPerDay) fail(429, `You've reached today's limit of ${GIG_LIMITS.gigsPerDay} gigs.`);
    await checkLinks(tx, userId, v.description);
    await tx.insert(gig).values({ id, ownerId: userId, ...v });
  });
  return id;
}

export async function updateGig(userId: string, id: string, input: Record<string, unknown>) {
  const admin = await isAdmin(userId);
  await getDb().transaction(async (tx) => {
    const g = await loadGig(tx, id);
    if (g.ownerId !== userId && !admin) fail(403, "Only the person who posted this gig can change it.");
    if (input.status !== undefined) {
      if (input.status !== "open" && input.status !== "closed") fail(400, "Unknown status.");
      if (input.status === "open" && g.status !== "open") {
        await lock(tx, `gig:create:${g.ownerId}`);
        const [{ open }] = await tx.select({ open: n }).from(gig).where(and(eq(gig.ownerId, g.ownerId), eq(gig.status, "open"), isNull(gig.deletedAt)));
        if (open >= GIG_LIMITS.openGigs) fail(429, `You can have ${GIG_LIMITS.openGigs} open gigs at a time.`);
      }
      await tx.update(gig).set({ status: input.status as "open" | "closed", updatedAt: new Date() }).where(eq(gig.id, id));
      return;
    }
    const r = cleanGig(input);
    if (!r.ok) return fail(400, r.message);
    await checkLinks(tx, g.ownerId, r.value.description);
    await tx.update(gig).set({ ...r.value, updatedAt: new Date() }).where(eq(gig.id, id));
  });
}

export async function deleteGig(userId: string, id: string) {
  const admin = await isAdmin(userId);
  const g = await loadGig(getDb(), id);
  if (g.ownerId !== userId && !admin) fail(403, "Only the person who posted this gig can delete it.");
  await getDb().transaction(async (tx) => {
    await tx.update(gig).set({ deletedAt: new Date() }).where(eq(gig.id, id));
    await tx.update(report).set({ resolvedAt: new Date() }).where(and(eq(report.targetType, "gig"), eq(report.targetId, id), isNull(report.resolvedAt)));
  });
}

export async function reportGig(userId: string, id: string, reason: unknown) {
  const why = (typeof reason === "string" ? reason.trim() : "").slice(0, LIMITS.reason) || "Other";
  await getDb().transaction(async (tx) => {
    const g = await loadGig(tx, id);
    if (g.ownerId === userId) fail(400, "You can't flag your own gig.");
    await lock(tx, `gig:report:${userId}`);
    const [{ today }] = await tx.select({ today: n }).from(report).where(and(eq(report.reporterId, userId), gt(report.createdAt, since())));
    if (today >= 20) fail(429, "You've reached today's flag limit.");
    await tx.insert(report).values({ reporterId: userId, targetType: "gig", targetId: id, reason: why }).onConflictDoNothing();
    const [{ flags }] = await tx
      .select({ flags: n })
      .from(report)
      .where(and(eq(report.targetType, "gig"), eq(report.targetId, id), isNull(report.resolvedAt)));
    if (flags >= FLAGS_TO_HIDE) await tx.update(gig).set({ hidden: true }).where(eq(gig.id, id));
  });
}

export type GigCard = {
  id: string;
  title: string;
  excerpt: string;
  skills: string[];
  size: GigSize;
  budgetType: BudgetType;
  budgetMin: number;
  budgetMax: number;
  location: string;
  status: "open" | "closed";
  proposalCount: number;
  createdAt: string;
  owner: { id: string; name: string };
};

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
const plain = (md: string) =>
  md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#>*_`~|-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export async function listGigs({ q, skill, size, page = 1 }: { q?: string; skill?: string; size?: string; page?: number }) {
  const db = getDb();
  const where: SQL[] = [eq(gig.status, "open"), isNull(gig.deletedAt), eq(gig.hidden, false)];
  if (skill) where.push(sql`${skill.toLowerCase().slice(0, 24)} = any(${gig.skills})`);
  if (size === "small" || size === "medium" || size === "large") where.push(eq(gig.size, size));
  for (const word of (q ?? "").trim().slice(0, 80).split(/\s+/).filter(Boolean).slice(0, 5)) {
    const like = `%${escapeLike(word)}%`;
    where.push(or(sql`${gig.title} ilike ${like}`, sql`${gig.description} ilike ${like}`)!);
  }
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({ g: gig, name: user.name })
      .from(gig)
      .innerJoin(user, eq(user.id, gig.ownerId))
      .where(and(...where))
      .orderBy(desc(gig.createdAt))
      .limit(GIG_PAGE_SIZE)
      .offset((Math.max(1, page) - 1) * GIG_PAGE_SIZE),
    db.select({ total: n }).from(gig).where(and(...where)),
  ]);
  const items: GigCard[] = rows.map(({ g, name }) => ({
    id: g.id,
    title: g.title,
    excerpt: plain(g.description).slice(0, 200),
    skills: g.skills,
    size: g.size,
    budgetType: g.budgetType,
    budgetMin: g.budgetMin,
    budgetMax: g.budgetMax,
    location: g.location,
    status: g.status,
    proposalCount: g.proposalCount,
    createdAt: g.createdAt.toISOString(),
    owner: { id: g.ownerId, name },
  }));
  return { items, total, pages: Math.max(1, Math.ceil(total / GIG_PAGE_SIZE)) };
}

/* ---------- Proposals and messages ---------- */

export async function submitProposal(userId: string, gigId: string, input: Record<string, unknown>) {
  const r = cleanProposal(input);
  if (!r.ok) return fail(400, r.message);
  const id = newId();
  await getDb().transaction(async (tx) => {
    await lock(tx, `gig:propose:${userId}`);
    const g = await loadGig(tx, gigId);
    if (g.ownerId === userId) fail(400, "You can't apply to your own gig.");
    if (g.status !== "open" || g.hidden) fail(409, "This gig isn't taking proposals.");
    const [mine] = await tx.select({ id: proposal.id }).from(proposal).where(and(eq(proposal.gigId, gigId), eq(proposal.userId, userId)));
    if (mine) fail(409, "You've already sent a proposal for this gig.");
    const [{ today }] = await tx.select({ today: n }).from(proposal).where(and(eq(proposal.userId, userId), gt(proposal.createdAt, since())));
    if (today >= GIG_LIMITS.proposalsPerDay) fail(429, `You've reached today's limit of ${GIG_LIMITS.proposalsPerDay} proposals.`);
    await checkLinks(tx, userId, r.value.note);
    await tx.insert(proposal).values({ id, gigId, userId, ...r.value });
    await tx.update(gig).set({ proposalCount: sql`${gig.proposalCount} + 1` }).where(eq(gig.id, gigId));
  });
  return id;
}

async function loadProposal(tx: Tx | ReturnType<typeof getDb>, id: string) {
  const [row] = await tx
    .select({ p: proposal, g: gig })
    .from(proposal)
    .innerJoin(gig, eq(gig.id, proposal.gigId))
    .where(and(eq(proposal.id, id), isNull(gig.deletedAt)));
  return row ?? fail(404, "That proposal no longer exists.");
}

/** The owner moves a proposal (shortlist, decline, hire); the applicant can only withdraw. */
export async function setProposalStatus(userId: string, id: string, status: unknown) {
  await getDb().transaction(async (tx) => {
    await lock(tx, `gig:proposal:${id}`);
    const { p, g } = await loadProposal(tx, id);
    const next = status as ProposalStatus;
    if (userId === p.userId) {
      if (next !== "withdrawn" || p.status === "hired" || p.status === "withdrawn") fail(400, "You can withdraw a proposal until you're hired.");
    } else if (userId === g.ownerId) {
      if (!ownerMoves[p.status].includes(next)) fail(400, "That change isn't possible for this proposal.");
    } else fail(404, "That proposal no longer exists.");
    await tx.update(proposal).set({ status: next, updatedAt: new Date() }).where(eq(proposal.id, id));
    // Withdrawn proposals no longer count on the board (withdrawing is final).
    if (next === "withdrawn") await tx.update(gig).set({ proposalCount: sql`greatest(${gig.proposalCount} - 1, 0)` }).where(eq(gig.id, g.id));
  });
}

export async function sendMessage(userId: string, proposalId: string, input: Record<string, unknown>) {
  const body = typeof input.body === "string" ? input.body.trim() : "";
  if (body.length < GIG_LIMITS.message.min || body.length > GIG_LIMITS.message.max)
    fail(400, `Messages need ${GIG_LIMITS.message.min} to ${GIG_LIMITS.message.max} characters.`);
  const secret = findSecret(body);
  if (secret) fail(400, `This looks like it contains ${secret}. Don't share passwords or keys in messages.`);
  const id = newId();
  await getDb().transaction(async (tx) => {
    const { p, g } = await loadProposal(tx, proposalId);
    if (userId !== p.userId && userId !== g.ownerId) fail(404, "That proposal no longer exists.");
    if (p.status === "withdrawn") fail(409, "This proposal was withdrawn.");
    await lock(tx, `gig:message:${userId}`);
    const [{ today }] = await tx.select({ today: n }).from(gigMessage).where(and(eq(gigMessage.senderId, userId), gt(gigMessage.createdAt, since())));
    if (today >= GIG_LIMITS.messagesPerDay) fail(429, "You've reached today's message limit.");
    await tx.insert(gigMessage).values({ id, proposalId, senderId: userId, body });
  });
  return id;
}

/* ---------- Reading ---------- */

export type MessageView = { id: string; body: string; mine: boolean; createdAt: string };

export type ProposalView = {
  id: string;
  note: string;
  price: number;
  timeline: string;
  status: ProposalStatus;
  createdAt: string;
  applicant: { id: string; name: string; points: number; headline: string };
  unread: number;
  messages: MessageView[];
};

export type GigView = GigCard & {
  description: string;
  hidden: boolean;
  viewer: { id: string; isOwner: boolean; isAdmin: boolean };
  /** Owner: every proposal (messages only for the selected one). Applicant: their own. Others: none. */
  proposals: ProposalView[];
  selected: string | null;
};

/** Reads a gig for a viewer and marks the shown thread as read. Proposals and messages are private to the two sides. */
export async function getGig(id: string, viewerId: string, selected?: string): Promise<GigView | null> {
  const db = getDb();
  const [row] = await db
    .select({ g: gig, name: user.name })
    .from(gig)
    .innerJoin(user, eq(user.id, gig.ownerId))
    .where(and(eq(gig.id, id), isNull(gig.deletedAt)));
  if (!row) return null;
  const { g } = row;
  const admin = await isAdmin(viewerId);
  const isOwner = g.ownerId === viewerId;
  const rows = await db
    .select({ p: proposal, name: user.name })
    .from(proposal)
    .innerJoin(user, eq(user.id, proposal.userId))
    .where(and(eq(proposal.gigId, id), isOwner ? undefined : eq(proposal.userId, viewerId)))
    .orderBy(asc(proposal.createdAt));
  // A gig hidden for review stays visible to its owner, admins and members who already applied.
  if (g.hidden && !isOwner && !admin && !rows.length) return null;
  const ids = rows.map((r) => r.p.id);
  const pick = isOwner ? (ids.includes(selected ?? "") ? selected! : null) : (ids[0] ?? null);

  const [pts, unreadRows, headlines, thread] = await Promise.all([
    pointsByUser(rows.map((r) => r.p.userId)),
    ids.length
      ? db
          .select({ proposalId: gigMessage.proposalId, unread: n })
          .from(gigMessage)
          .where(and(inArray(gigMessage.proposalId, ids), ne(gigMessage.senderId, viewerId), isNull(gigMessage.readAt)))
          .groupBy(gigMessage.proposalId)
      : [],
    rows.length
      ? db
          .select({ userId: schema.memberProfile.userId, headline: schema.memberProfile.headline })
          .from(schema.memberProfile)
          .where(inArray(schema.memberProfile.userId, rows.map((r) => r.p.userId)))
      : [],
    pick ? db.select().from(gigMessage).where(eq(gigMessage.proposalId, pick)).orderBy(asc(gigMessage.createdAt)) : [],
  ]);
  if (pick)
    await db
      .update(gigMessage)
      .set({ readAt: new Date() })
      .where(and(eq(gigMessage.proposalId, pick), ne(gigMessage.senderId, viewerId), isNull(gigMessage.readAt)));
  const unread = new Map(unreadRows.map((u) => [u.proposalId, u.unread]));
  const headline = new Map(headlines.map((h) => [h.userId, h.headline]));

  return {
    id: g.id,
    title: g.title,
    excerpt: "",
    description: g.description,
    skills: g.skills,
    size: g.size,
    budgetType: g.budgetType,
    budgetMin: g.budgetMin,
    budgetMax: g.budgetMax,
    location: g.location,
    status: g.status,
    proposalCount: g.proposalCount,
    createdAt: g.createdAt.toISOString(),
    owner: { id: g.ownerId, name: row.name },
    hidden: g.hidden,
    viewer: { id: viewerId, isOwner, isAdmin: admin },
    selected: pick,
    proposals: rows.map(({ p, name }) => ({
      id: p.id,
      note: p.note,
      price: p.price,
      timeline: p.timeline,
      status: p.status,
      createdAt: p.createdAt.toISOString(),
      applicant: { id: p.userId, name, points: pts.get(p.userId) ?? 0, headline: headline.get(p.userId) ?? "" },
      unread: p.id === pick ? 0 : (unread.get(p.id) ?? 0),
      messages:
        p.id === pick ? thread.map((m) => ({ id: m.id, body: m.body, mine: m.senderId === viewerId, createdAt: m.createdAt.toISOString() })) : [],
    })),
  };
}

/** The signed-in member's gigs and proposals, with unread message counts, for the top of /gigs. */
export async function myGigActivity(userId: string) {
  const db = getDb();
  const unreadFor = (proposalIds: SQL) =>
    sql<number>`(select count(*) from ${gigMessage} where ${gigMessage.proposalId} in (${proposalIds}) and ${gigMessage.senderId} <> ${userId} and ${gigMessage.readAt} is null)::int`;
  const [mine, applied] = await Promise.all([
    db
      .select({
        id: gig.id,
        title: gig.title,
        status: gig.status,
        proposals: gig.proposalCount,
        unread: unreadFor(sql`select ${proposal.id} from ${proposal} where ${proposal.gigId} = ${gig.id}`),
      })
      .from(gig)
      .where(and(eq(gig.ownerId, userId), isNull(gig.deletedAt)))
      .orderBy(desc(gig.createdAt))
      .limit(10),
    db
      .select({
        gigId: gig.id,
        title: gig.title,
        status: proposal.status,
        unread: unreadFor(sql`${proposal.id}`),
      })
      .from(proposal)
      .innerJoin(gig, eq(gig.id, proposal.gigId))
      .where(and(eq(proposal.userId, userId), isNull(gig.deletedAt)))
      .orderBy(desc(proposal.updatedAt))
      .limit(10),
  ]);
  return { mine, applied };
}
