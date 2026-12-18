import "server-only";
import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, gt, gte, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { isAdmin } from "@/lib/admin";
import { canJoinDiscussion } from "@/lib/discussion-access";
import { parseRef } from "@/lib/discussion-rules";
import { getCatalog } from "@/lib/catalog";
import { EXAM_COPY_MESSAGE, looksLikeExamContent } from "@/lib/exam-guard";
import {
  checkBody,
  checkComment,
  checkTitle,
  cleanTags,
  countLinks,
  DAILY_LIMITS,
  DAILY_VOTE_POINTS_CAP,
  difficulties,
  DOWNVOTE_MIN_POINTS,
  FLAGS_TO_HIDE,
  LIMITS,
  LINKS_MIN_POINTS,
  NEW_MEMBER_MAX_LINKS,
  PAGE_SIZE,
  pointsFor,
  REP,
  VOTE_MIN_ACCOUNT_AGE_HOURS,
  type Difficulty,
  type PostKind,
  type RepReason,
  type VoteTarget,
} from "@/lib/community-rules";

const { post, answer, comment, vote, repEvent, report, user, gig } = schema;

type Db = ReturnType<typeof getDb>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** A refusal with the HTTP status the API should answer with. */
export class CommunityError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const fail = (status: number, message: string): never => {
  throw new CommunityError(status, message);
};

export const newId = () => randomBytes(9).toString("base64url");
const dayAgo = () => new Date(Date.now() - 24 * 60 * 60 * 1000);
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/* ---------- Points ---------- */

export async function memberPoints(userId: string, db: Db | Tx = getDb()) {
  const [r] = await db
    .select({ points: sql<number>`coalesce(sum(${repEvent.points}), 0)::int` })
    .from(repEvent)
    .where(eq(repEvent.userId, userId));
  return r?.points ?? 0;
}

export async function pointsByUser(ids: string[]) {
  const map = new Map<string, number>();
  if (!ids.length) return map;
  const rows = await getDb()
    .select({ userId: repEvent.userId, points: sql<number>`coalesce(sum(${repEvent.points}), 0)::int` })
    .from(repEvent)
    .where(inArray(repEvent.userId, [...new Set(ids)]))
    .groupBy(repEvent.userId);
  for (const r of rows) map.set(r.userId, r.points);
  return map;
}

export async function award(tx: Tx, userId: string, reason: RepReason, refId: string, points: number, actorId = "") {
  await tx.insert(repEvent).values({ userId, reason, refId, actorId, points }).onConflictDoNothing();
}

async function revoke(tx: Tx, where: SQL) {
  await tx.delete(repEvent).where(where);
}

/** Upvote points left today for a member under the daily cap. */
export async function votePointsLeft(tx: Tx, userId: string) {
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const [r] = await tx
    .select({ sum: sql<number>`coalesce(sum(${repEvent.points}), 0)::int` })
    .from(repEvent)
    .where(
      and(
        eq(repEvent.userId, userId),
        inArray(repEvent.reason, ["question_upvoted", "answer_upvoted", "explanation_upvoted", "beginner_clear", "review_helpful"]),
        gte(repEvent.createdAt, startOfDay),
      ),
    );
  return Math.max(0, DAILY_VOTE_POINTS_CAP - (r?.sum ?? 0));
}

/* ---------- Limits ---------- */

/** Serialises one member's writes of one kind so two quick requests can't both slip under a limit. */
export const lock = (tx: Tx, key: string) => tx.execute(sql`select pg_advisory_xact_lock(hashtext(${key}))`);

export async function underDailyLimit(tx: Tx, userId: string, kind: keyof typeof DAILY_LIMITS) {
  await lock(tx, `community:${kind}:${userId}`);
  const since = dayAgo();
  const count = async (q: Promise<{ n: number }[]>) => (await q)[0]?.n ?? 0;
  const n = sql<number>`count(*)::int`;
  const used =
    kind === "question"
      ? await count(tx.select({ n }).from(post).where(and(eq(post.authorId, userId), gt(post.createdAt, since))))
      : kind === "answer"
        ? await count(tx.select({ n }).from(answer).where(and(eq(answer.authorId, userId), gt(answer.createdAt, since))))
        : kind === "comment"
          ? await count(tx.select({ n }).from(comment).where(and(eq(comment.authorId, userId), gt(comment.createdAt, since))))
          : kind === "vote"
            ? // Beginner marks and helpful-review marks are votes too, stored only as rep events.
              (await count(tx.select({ n }).from(vote).where(and(eq(vote.userId, userId), gt(vote.createdAt, since))))) +
              (await count(
                tx
                  .select({ n })
                  .from(repEvent)
                  .where(and(eq(repEvent.actorId, userId), inArray(repEvent.reason, ["beginner_clear", "review_helpful"]), gt(repEvent.createdAt, since))),
              ))
            : await count(tx.select({ n }).from(report).where(and(eq(report.reporterId, userId), gt(report.createdAt, since))));
  if (used >= DAILY_LIMITS[kind]) fail(429, `You've reached today's limit of ${DAILY_LIMITS[kind]}. Try again tomorrow.`);
}

export async function checkLinks(tx: Tx, userId: string, text: string) {
  if (countLinks(text) <= NEW_MEMBER_MAX_LINKS) return;
  if ((await memberPoints(userId, tx)) < LINKS_MIN_POINTS)
    fail(400, `New members can include up to ${NEW_MEMBER_MAX_LINKS} links. Earn ${LINKS_MIN_POINTS} points to post more.`);
}

/** Refuses text that copies a live exam question (community guidelines: no exam dumps). */
export const noExamCopy = async (...texts: string[]) => {
  if (await looksLikeExamContent(texts.join("\n"))) fail(400, EXAM_COPY_MESSAGE);
};

export const must = (c: { ok: true } | { ok: false; message: string }) => {
  if (!c.ok) fail(400, c.message);
};

/* ---------- Posts ---------- */

export type NewPost = { kind?: unknown; title?: unknown; body?: unknown; tags?: unknown; difficulty?: unknown };

export async function createPost(userId: string, input: NewPost) {
  const kind: PostKind = input.kind === "challenge" ? "challenge" : "question";
  const title = str(input.title).replace(/\s+/g, " ");
  const body = str(input.body);
  const tags = cleanTags(input.tags);
  must(checkTitle(title));
  must(checkBody(body));
  await noExamCopy(title, body);
  let difficulty: Difficulty | null = null;
  if (kind === "challenge") {
    if (!(await isAdmin(userId))) fail(403, "Only admins can set challenges for now.");
    difficulty = difficulties.find((d) => d.id === input.difficulty)?.id ?? fail(400, "Pick a difficulty.");
  }
  const id = newId();
  await getDb().transaction(async (tx) => {
    await underDailyLimit(tx, userId, "question");
    await checkLinks(tx, userId, body);
    await tx.insert(post).values({
      id,
      kind,
      authorId: userId,
      title,
      body,
      tags,
      difficulty,
      points: difficulty ? pointsFor(difficulty) : null,
    });
  });
  return id;
}

async function loadPost(tx: Db | Tx, id: string) {
  const [p] = await tx.select().from(post).where(and(eq(post.id, id), isNull(post.deletedAt)));
  return p ?? fail(404, "That post no longer exists.");
}

/**
 * Discussions open only after the member submits their own attempt, so their explanations
 * are refused by id, as if they didn't exist, to anyone who hasn't. Their post-level actions
 * (edit, vote, comment, answer) go through the lab or war room page instead.
 */
async function requireDiscussionAccess(tx: Db | Tx, userId: string, p: typeof post.$inferSelect) {
  if (!(await canJoinDiscussion(userId, p.ref, tx))) fail(404, "That post no longer exists.");
}

const notForDiscussions = (p: typeof post.$inferSelect) => {
  if (p.kind === "discussion") fail(400, "Discussions are joined from their lab or war room page.");
};

export async function updatePost(userId: string, id: string, input: NewPost & { status?: unknown }) {
  const admin = await isAdmin(userId);
  await getDb().transaction(async (tx) => {
    const p = await loadPost(tx, id);
    notForDiscussions(p);
    // Closing a challenge reveals every solution; only admins can do it.
    if (input.status !== undefined) {
      if (!admin || p.kind !== "challenge") fail(403, "Only admins can open or close challenges.");
      if (input.status !== "open" && input.status !== "closed") fail(400, "Unknown status.");
      await tx.update(post).set({ status: input.status as "open" | "closed", updatedAt: new Date() }).where(eq(post.id, id));
      return;
    }
    if (p.authorId !== userId && !admin) fail(403, "You can only edit your own posts.");
    const title = str(input.title).replace(/\s+/g, " ");
    const body = str(input.body);
    must(checkTitle(title));
    must(checkBody(body));
    await noExamCopy(title, body);
    await checkLinks(tx, p.authorId, body);
    await tx
      .update(post)
      .set({ title, body, tags: cleanTags(input.tags), updatedAt: new Date(), lastActivityAt: new Date() })
      .where(eq(post.id, id));
  });
}

/** Close open flags on removed items so they leave the moderation queue. */
async function resolveReports(tx: Tx, ids: string[]) {
  if (ids.length) await tx.update(report).set({ resolvedAt: new Date() }).where(and(inArray(report.targetId, ids), isNull(report.resolvedAt)));
}

const commentIdsOn = async (tx: Tx, ids: string[]) =>
  ids.length ? (await tx.select({ id: comment.id }).from(comment).where(inArray(comment.targetId, ids))).map((c) => c.id) : [];

/** Soft delete a post and take back every point it and its answers earned. */
async function removePost(tx: Tx, id: string) {
  const ids = (await tx.select({ id: answer.id }).from(answer).where(eq(answer.postId, id))).map((a) => a.id);
  await tx.update(post).set({ deletedAt: new Date() }).where(eq(post.id, id));
  const commentIds = await commentIdsOn(tx, [id, ...ids]);
  await revoke(tx, inArray(repEvent.refId, [id, ...ids, ...commentIds]));
  await resolveReports(tx, [id, ...ids, ...commentIds]);
}

export async function deletePost(userId: string, id: string) {
  const admin = await isAdmin(userId);
  await getDb().transaction(async (tx) => {
    const p = await loadPost(tx, id);
    if (!admin) {
      notForDiscussions(p);
      if (p.authorId !== userId) fail(403, "You can only delete your own posts.");
      if (p.acceptedAnswerId) fail(409, "This question has an accepted answer, so it stays up to help others.");
    }
    await removePost(tx, id);
  });
}

/* ---------- Answers ---------- */

export async function createAnswer(userId: string, postId: string, input: { body?: unknown }) {
  const body = str(input.body);
  must(checkBody(body));
  await noExamCopy(body);
  const id = newId();
  await getDb().transaction(async (tx) => {
    const p = await loadPost(tx, postId);
    notForDiscussions(p);
    if (p.hidden) fail(409, "This post is under review.");
    if (p.kind === "challenge") {
      if (p.status === "closed") fail(409, "This challenge is closed.");
      // Locked first so a double submit can't slip two solutions past the check below.
      await lock(tx, `community:solution:${userId}:${postId}`);
      const [mine] = await tx
        .select({ id: answer.id })
        .from(answer)
        .where(and(eq(answer.postId, postId), eq(answer.authorId, userId), isNull(answer.deletedAt)));
      if (mine) fail(409, "You've already submitted a solution. Edit it instead.");
    }
    await underDailyLimit(tx, userId, "answer");
    await checkLinks(tx, userId, body);
    await tx.insert(answer).values({ id, postId, authorId: userId, body });
    await tx
      .update(post)
      .set({ answerCount: sql`${post.answerCount} + 1`, lastActivityAt: new Date() })
      .where(eq(post.id, postId));
  });
  return id;
}

async function loadAnswer(tx: Db | Tx, id: string) {
  const [a] = await tx
    .select({ a: answer, p: post })
    .from(answer)
    .innerJoin(post, eq(post.id, answer.postId))
    .where(and(eq(answer.id, id), isNull(answer.deletedAt), isNull(post.deletedAt)));
  return a ?? fail(404, "That answer no longer exists.");
}

export async function updateAnswer(userId: string, id: string, input: { body?: unknown }) {
  const body = str(input.body);
  must(checkBody(body));
  await noExamCopy(body);
  const admin = await isAdmin(userId);
  await getDb().transaction(async (tx) => {
    const { a, p } = await loadAnswer(tx, id);
    notForDiscussions(p);
    if (a.authorId !== userId && !admin) fail(403, "You can only edit your own answers.");
    if (a.approved && !admin) fail(409, "Approved solutions are locked.");
    // Closing reveals every solution, so later edits could copy a winning one.
    if (p.kind === "challenge" && p.status === "closed" && !admin) fail(409, "This challenge is closed, so solutions are locked.");
    await checkLinks(tx, a.authorId, body);
    await tx.update(answer).set({ body, updatedAt: new Date() }).where(eq(answer.id, id));
  });
}

async function removeAnswer(tx: Tx, a: typeof answer.$inferSelect, p: typeof post.$inferSelect) {
  await tx.update(answer).set({ deletedAt: new Date() }).where(eq(answer.id, a.id));
  await tx
    .update(post)
    .set({
      answerCount: sql`greatest(${post.answerCount} - 1, 0)`,
      ...(p.acceptedAnswerId === a.id ? { acceptedAnswerId: null, status: "open" as const } : {}),
    })
    .where(eq(post.id, p.id));
  const commentIds = await commentIdsOn(tx, [a.id]);
  // Review comments carry their own points (review_helpful), so revoke those too.
  await revoke(tx, inArray(repEvent.refId, [a.id, ...commentIds]));
  await resolveReports(tx, [a.id, ...commentIds]);
}

export async function deleteAnswer(userId: string, id: string) {
  const admin = await isAdmin(userId);
  await getDb().transaction(async (tx) => {
    const { a, p } = await loadAnswer(tx, id);
    if (!admin) {
      if (a.authorId !== userId) fail(403, "You can only delete your own answers.");
      if (p.acceptedAnswerId === a.id || a.approved) fail(409, "Accepted answers and approved solutions stay up.");
    }
    await removeAnswer(tx, a, p);
  });
}

/**
 * Questions: the asker accepts one answer (again to undo). Challenges: an admin approves
 * any number of correct solutions, each earning the challenge's points.
 */
export async function acceptAnswer(userId: string, id: string) {
  const admin = await isAdmin(userId);
  return getDb().transaction(async (tx) => {
    await lock(tx, `community:accept:${id}`);
    const { a, p } = await loadAnswer(tx, id);
    notForDiscussions(p);
    if (a.hidden || p.hidden) fail(409, "This is under review.");
    await lock(tx, `community:accept-post:${p.id}`);
    const [fresh] = await tx.select().from(post).where(eq(post.id, p.id));
    if (p.kind === "challenge") {
      if (!admin) fail(403, "Only admins can approve challenge solutions.");
      const approved = !a.approved;
      await tx.update(answer).set({ approved }).where(eq(answer.id, id));
      if (approved && a.authorId !== p.authorId) await award(tx, a.authorId, "challenge_solved", id, p.points ?? 0);
      else await revoke(tx, and(eq(repEvent.refId, id), eq(repEvent.reason, "challenge_solved"))!);
      return { accepted: approved };
    }
    if (fresh.authorId !== userId) fail(403, "Only the person who asked can accept an answer.");
    const previous = fresh.acceptedAnswerId;
    if (previous) await revoke(tx, and(eq(repEvent.refId, previous), inArray(repEvent.reason, ["answer_accepted", "accepted_answer"]))!);
    if (previous === id) {
      await tx.update(post).set({ acceptedAnswerId: null, status: "open" }).where(eq(post.id, p.id));
      return { accepted: false };
    }
    await tx.update(post).set({ acceptedAnswerId: id, status: "solved", lastActivityAt: new Date() }).where(eq(post.id, p.id));
    if (a.authorId !== userId) {
      await award(tx, a.authorId, "answer_accepted", id, REP.answer_accepted);
      await award(tx, userId, "accepted_answer", id, REP.accepted_answer);
    }
    return { accepted: true };
  });
}

/**
 * An answer the member is allowed to act on. Others' challenge solutions are private while the
 * challenge is open, so voting, commenting or flagging them by id is refused as if they didn't exist.
 */
async function visibleAnswer(tx: Tx, userId: string, id: string) {
  const { a, p } = await loadAnswer(tx, id);
  if (p.kind === "challenge" && !(await canSeeSolution(userId, a.authorId, p))) fail(404, "That answer no longer exists.");
  if (p.kind === "discussion") await requireDiscussionAccess(tx, userId, p);
  return { ...a, postKind: p.kind };
}

/* ---------- Votes ---------- */

export async function castVote(userId: string, targetType: unknown, targetId: unknown, value: unknown) {
  if (targetType !== "post" && targetType !== "answer") fail(400, "Unknown target.");
  if (typeof targetId !== "string" || !targetId) fail(400, "Unknown target.");
  if (value !== 1 && value !== -1 && value !== 0) fail(400, "Vote must be 1, -1 or 0.");
  const type = targetType as VoteTarget;
  const tid = targetId as string;
  const v = value as -1 | 0 | 1;

  return getDb().transaction(async (tx) => {
    await lock(tx, `community:vote:${userId}:${type}:${tid}`);
    const target = type === "post" ? await loadPost(tx, tid) : await visibleAnswer(tx, userId, tid);
    const discussion = "postKind" in target ? target.postKind === "discussion" : target.kind === "discussion";
    if (type === "post" && discussion) fail(400, "Vote on the explanations instead.");
    if (target.hidden) fail(409, "This is under review.");
    if (target.authorId === userId) fail(403, "You can't vote on your own post.");

    const [existing] = await tx
      .select({ value: vote.value })
      .from(vote)
      .where(and(eq(vote.userId, userId), eq(vote.targetType, type), eq(vote.targetId, tid)));
    const old = existing?.value ?? 0;
    if (old === v) return { value: v, score: target.score };

    if (v !== 0) {
      const [me] = await tx.select({ createdAt: user.createdAt }).from(user).where(eq(user.id, userId));
      if (!me || Date.now() - me.createdAt.getTime() < VOTE_MIN_ACCOUNT_AGE_HOURS * 3600_000)
        fail(403, "New accounts can vote after their first day.");
      if (v === -1 && (await memberPoints(userId, tx)) < DOWNVOTE_MIN_POINTS)
        fail(403, `Downvoting unlocks at ${DOWNVOTE_MIN_POINTS} community points.`);
      if (old === 0) await underDailyLimit(tx, userId, "vote");
    }

    // Undo whatever the old vote earned, then record the new one.
    await revoke(tx, and(eq(repEvent.refId, tid), eq(repEvent.actorId, userId))!);
    if (v === 0) await tx.delete(vote).where(and(eq(vote.userId, userId), eq(vote.targetType, type), eq(vote.targetId, tid)));
    else
      await tx
        .insert(vote)
        .values({ userId, targetType: type, targetId: tid, value: v })
        .onConflictDoUpdate({ target: [vote.userId, vote.targetType, vote.targetId], set: { value: v, createdAt: new Date() } });

    if (v === 1) {
      const reason = type === "post" ? "question_upvoted" : discussion ? "explanation_upvoted" : "answer_upvoted";
      const pts = Math.min(REP[reason], await votePointsLeft(tx, target.authorId));
      await award(tx, target.authorId, reason, tid, pts, userId);
    } else if (v === -1) {
      await award(tx, target.authorId, "downvoted", tid, REP.downvoted, userId);
      if (type === "answer") await award(tx, userId, "downvote_cast", tid, REP.downvote_cast, userId);
    }

    const table = type === "post" ? post : answer;
    const [row] = await tx
      .update(table)
      .set({ score: sql`${table.score} + ${v - old}` })
      .where(eq(table.id, tid))
      .returning({ score: table.score });
    return { value: v, score: row.score };
  });
}

/* ---------- Comments ---------- */

export async function addComment(userId: string, targetType: unknown, targetId: unknown, input: { body?: unknown }) {
  if (targetType !== "post" && targetType !== "answer") fail(400, "Unknown target.");
  if (typeof targetId !== "string") fail(400, "Unknown target.");
  const body = str(input.body).replace(/\s+/g, " ");
  must(checkComment(body));
  await noExamCopy(body);
  const id = newId();
  await getDb().transaction(async (tx) => {
    let postId: string;
    if (targetType === "post") {
      const p = await loadPost(tx, targetId as string);
      notForDiscussions(p);
      if (p.hidden) fail(409, "This is under review.");
      postId = p.id;
    } else {
      const a = await visibleAnswer(tx, userId, targetId as string);
      if (a.hidden) fail(409, "This is under review.");
      postId = a.postId;
    }
    await underDailyLimit(tx, userId, "comment");
    await checkLinks(tx, userId, body);
    await tx.insert(comment).values({ id, targetType: targetType as VoteTarget, targetId: targetId as string, authorId: userId, body });
    await tx.update(post).set({ lastActivityAt: new Date() }).where(eq(post.id, postId));
  });
  return id;
}

export async function deleteComment(userId: string, id: string) {
  const admin = await isAdmin(userId);
  const [c] = await getDb().select().from(comment).where(and(eq(comment.id, id), isNull(comment.deletedAt)));
  if (!c) fail(404, "That comment no longer exists.");
  if (c!.authorId !== userId && !admin) fail(403, "You can only delete your own comments.");
  await getDb().transaction(async (tx) => {
    await tx.update(comment).set({ deletedAt: new Date() }).where(eq(comment.id, id));
    // Peer reviews can carry points (marked helpful); take them back with the review.
    await revoke(tx, eq(repEvent.refId, id));
    await resolveReports(tx, [id]);
  });
}

/* ---------- Reports and moderation ---------- */

const targetTable = { post, answer, comment } as const;

export async function reportItem(userId: string, targetType: unknown, targetId: unknown, reason: unknown) {
  if (targetType !== "post" && targetType !== "answer" && targetType !== "comment") fail(400, "Unknown target.");
  if (typeof targetId !== "string") fail(400, "Unknown target.");
  const why = str(reason).slice(0, LIMITS.reason) || "Other";
  const type = targetType as keyof typeof targetTable;
  const table = targetTable[type];
  await getDb().transaction(async (tx) => {
    const [t] = await tx
      .select({ authorId: table.authorId })
      .from(table)
      .where(and(eq(table.id, targetId as string), isNull(table.deletedAt)));
    if (!t) fail(404, "That item no longer exists.");
    // Access first, so a locked item answers 404 whoever wrote it.
    if (type === "answer") await visibleAnswer(tx, userId, targetId as string);
    if (type === "post") notForDiscussions(await loadPost(tx, targetId as string));
    if (type === "comment") {
      // A comment on a private solution or a locked discussion is as hidden as the answer it is on.
      const [c] = await tx.select({ targetType: comment.targetType, targetId: comment.targetId }).from(comment).where(eq(comment.id, targetId as string));
      if (c?.targetType === "answer") await visibleAnswer(tx, userId, c.targetId);
    }
    if (t!.authorId === userId) fail(400, "You can't flag your own post.");
    await underDailyLimit(tx, userId, "report");
    await tx
      .insert(report)
      .values({ reporterId: userId, targetType: type, targetId: targetId as string, reason: why })
      .onConflictDoNothing();
    const [{ n }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(report)
      .where(and(eq(report.targetType, type), eq(report.targetId, targetId as string), isNull(report.resolvedAt)));
    if (n >= FLAGS_TO_HIDE) await tx.update(table).set({ hidden: true }).where(eq(table.id, targetId as string));
  });
}

export type QueueItem = {
  targetType: keyof typeof targetTable | "gig";
  targetId: string;
  postId: string;
  /** Where the item is shown: the community post, or the lab or war room page for discussions. */
  href: string;
  excerpt: string;
  authorName: string;
  hidden: boolean;
  reasons: string[];
  flags: number;
};

export async function moderationQueue(): Promise<QueueItem[]> {
  const cat = await getCatalog();
  const db = getDb();
  const flagged = await db
    .select({
      targetType: report.targetType,
      targetId: report.targetId,
      flags: sql<number>`count(*)::int`,
      reasons: sql<string[]>`array_agg(distinct ${report.reason})`,
    })
    .from(report)
    .where(isNull(report.resolvedAt))
    .groupBy(report.targetType, report.targetId)
    // Possible exam leaks first, then the most flagged.
    .orderBy(desc(sql`bool_or(${report.reason} = 'Shares exam questions or answers')`), desc(sql`count(*)`))
    .limit(100);
  const items: QueueItem[] = [];
  for (const f of flagged) {
    if (f.targetType === "gig") {
      const [g] = await db
        .select({ id: gig.id, title: gig.title, body: gig.description, hidden: gig.hidden, name: user.name })
        .from(gig)
        .innerJoin(user, eq(user.id, gig.ownerId))
        .where(and(eq(gig.id, f.targetId), isNull(gig.deletedAt)));
      if (g)
        items.push({
          targetType: "gig",
          targetId: g.id,
          postId: "",
          href: `/gigs/${g.id}`,
          excerpt: `${g.title}: ${g.body.slice(0, 240)}`,
          authorName: g.name,
          hidden: g.hidden,
          reasons: f.reasons,
          flags: f.flags,
        });
      continue;
    }
    const type = f.targetType as keyof typeof targetTable;
    let row: { body: string; authorId: string; hidden: boolean; postId: string; title?: string } | undefined;
    if (type === "post") {
      const [p] = await db.select().from(post).where(and(eq(post.id, f.targetId), isNull(post.deletedAt)));
      row = p && { body: p.body, authorId: p.authorId, hidden: p.hidden, postId: p.id, title: p.title };
    } else if (type === "answer") {
      const [r] = await db
        .select({ a: answer })
        .from(answer)
        .innerJoin(post, eq(post.id, answer.postId))
        .where(and(eq(answer.id, f.targetId), isNull(answer.deletedAt), isNull(post.deletedAt)));
      row = r && { body: r.a.body, authorId: r.a.authorId, hidden: r.a.hidden, postId: r.a.postId };
    } else {
      const [c] = await db.select().from(comment).where(and(eq(comment.id, f.targetId), isNull(comment.deletedAt)));
      if (c) {
        const postId = c.targetType === "post" ? c.targetId : ((await db.select({ p: answer.postId }).from(answer).where(eq(answer.id, c.targetId)))[0]?.p ?? "");
        row = { body: c.body, authorId: c.authorId, hidden: c.hidden, postId };
      }
    }
    if (!row) continue;
    const [author] = await db.select({ name: user.name }).from(user).where(eq(user.id, row.authorId));
    const [parent] = await db.select({ kind: post.kind, ref: post.ref }).from(post).where(eq(post.id, row.postId));
    items.push({
      targetType: type,
      targetId: f.targetId,
      postId: row.postId,
      href: (parent?.kind === "discussion" && parseRef(parent.ref, cat)?.href) || `/community/p/${row.postId}`,
      excerpt: (row.title ? `${row.title}: ` : "") + row.body.slice(0, 240),
      authorName: author?.name ?? "Unknown",
      hidden: row.hidden,
      reasons: f.reasons,
      flags: f.flags,
    });
  }
  return items;
}

/** Admin decision on a flagged item: keep it (unhide) or remove it (and its points). */
export async function moderate(userId: string, targetType: unknown, targetId: unknown, action: unknown) {
  if (!(await isAdmin(userId))) fail(403, "Admins only.");
  if (targetType !== "post" && targetType !== "answer" && targetType !== "comment" && targetType !== "gig") fail(400, "Unknown target.");
  if (action !== "keep" && action !== "remove") fail(400, "Unknown action.");
  const id = String(targetId);
  if (targetType === "gig") {
    await getDb().transaction(async (tx) => {
      await tx
        .update(gig)
        .set(action === "keep" ? { hidden: false } : { deletedAt: new Date() })
        .where(eq(gig.id, id));
      await resolveReports(tx, [id]);
    });
    return;
  }
  const type = targetType as keyof typeof targetTable;
  await getDb().transaction(async (tx) => {
    if (action === "keep") {
      const table = targetTable[type];
      await tx.update(table).set({ hidden: false }).where(eq(table.id, id));
    } else if (type === "post") await removePost(tx, id);
    else if (type === "answer") {
      const { a, p } = await loadAnswer(tx, id);
      await removeAnswer(tx, a, p);
    } else {
      await tx.update(comment).set({ deletedAt: new Date() }).where(eq(comment.id, id));
      await revoke(tx, eq(repEvent.refId, id));
    }
    await resolveReports(tx, [id]);
  });
}

/* ---------- Reading ---------- */

export type Author = { id: string; name: string; image: string | null; points: number };

export type FeedItem = {
  id: string;
  kind: PostKind;
  title: string;
  excerpt: string;
  tags: string[];
  status: string;
  difficulty: Difficulty | null;
  points: number | null;
  score: number;
  answerCount: number;
  solved: boolean;
  createdAt: string;
  lastActivityAt: string;
  author: Author;
};

export type FeedQuery = { kind: PostKind; sort?: string; tag?: string; q?: string; page?: number };

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** Strip Markdown so feed excerpts read as plain sentences. */
const plain = (md: string) =>
  md
    .replace(/```[\s\S]*?```/g, " [code] ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*(?:[-+*]|\d+\.)\s+/gm, "")
    .replace(/[#>*~|]+|(^|\s)_+|_+(?=\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const excerpt = (md: string, max = 180) => {
  const text = plain(md);
  return text.length <= max ? text : `${text.slice(0, max).replace(/\s+\S*$/, "")}…`;
};

export async function listPosts({ kind, sort = "active", tag, q, page = 1 }: FeedQuery) {
  const db = getDb();
  const where = [eq(post.kind, kind), isNull(post.deletedAt), eq(post.hidden, false)];
  const t = cleanTags([tag])[0];
  if (t) where.push(sql`${t} = any(${post.tags})`);
  // Every word must appear in the title or the text, in any order.
  for (const word of (q ?? "").trim().slice(0, 100).split(/\s+/).filter(Boolean).slice(0, 6)) {
    const like = `%${escapeLike(word)}%`;
    where.push(or(sql`${post.title} ilike ${like}`, sql`${post.body} ilike ${like}`)!);
  }
  if (sort === "unanswered") where.push(eq(post.answerCount, 0));
  const order =
    sort === "new" ? [desc(post.createdAt)] : sort === "top" ? [desc(post.score), desc(post.createdAt)] : [desc(post.lastActivityAt)];

  const [rows, [{ total }]] = await Promise.all([
    db
      .select({ p: post, name: user.name, image: user.image })
      .from(post)
      .innerJoin(user, eq(user.id, post.authorId))
      .where(and(...where))
      .orderBy(...order)
      .limit(PAGE_SIZE)
      .offset((Math.max(1, page) - 1) * PAGE_SIZE),
    db.select({ total: sql<number>`count(*)::int` }).from(post).where(and(...where)),
  ]);
  const pts = await pointsByUser(rows.map((r) => r.p.authorId));
  const items: FeedItem[] = rows.map(({ p, name, image }) => ({
    id: p.id,
    kind,
    title: p.title,
    excerpt: excerpt(p.body),
    tags: p.tags,
    status: p.status,
    difficulty: p.difficulty,
    points: p.points,
    score: p.score,
    answerCount: p.answerCount,
    solved: p.status === "solved",
    createdAt: p.createdAt.toISOString(),
    lastActivityAt: p.lastActivityAt.toISOString(),
    author: { id: p.authorId, name, image, points: pts.get(p.authorId) ?? 0 },
  }));
  return { items, total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

/** Questions that share words with a draft title, best match first: the "already answered?" hint. */
export async function similarQuestions(title: string) {
  const words = [...new Set(title.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [])].slice(0, 12);
  if (!words.length) return [];
  const query = sql`to_tsquery('english', ${words.join(" | ")})`;
  const doc = sql`to_tsvector('english', ${post.title})`;
  return getDb()
    .select({ id: post.id, title: post.title, answerCount: post.answerCount, solved: sql<boolean>`${post.status} = 'solved'` })
    .from(post)
    .where(and(eq(post.kind, "question"), isNull(post.deletedAt), eq(post.hidden, false), sql`${doc} @@ ${query}`))
    .orderBy(desc(sql`ts_rank(${doc}, ${query})`), desc(post.score))
    .limit(5);
}

/** Most used tags, for the filter chips. */
export async function popularTags(kind: PostKind, limit = 12) {
  const rows = await getDb().execute<{ tag: string; n: number }>(
    sql`select tag, count(*)::int as n from ${post}, unnest(${post.tags}) as tag
        where ${post.kind} = ${kind} and ${post.deletedAt} is null and ${post.hidden} = false
        group by tag order by n desc, tag asc limit ${limit}`,
  );
  return rows.rows.map((r) => r.tag);
}

export type CommentView = { id: string; body: string; createdAt: string; author: Author; mine: boolean; hidden: boolean };

export type AnswerView = {
  id: string;
  body: string;
  score: number;
  myVote: number;
  accepted: boolean;
  approved: boolean;
  hidden: boolean;
  mine: boolean;
  createdAt: string;
  updatedAt: string;
  author: Author;
  comments: CommentView[];
};

export type PostView = {
  id: string;
  kind: PostKind;
  title: string;
  body: string;
  tags: string[];
  status: string;
  difficulty: Difficulty | null;
  points: number | null;
  score: number;
  myVote: number;
  hidden: boolean;
  mine: boolean;
  createdAt: string;
  updatedAt: string;
  author: Author;
  comments: CommentView[];
  answers: AnswerView[];
  /** Challenge solutions the viewer can't see yet (others' work while the challenge is open). */
  hiddenSolutions: number;
  viewer: { id: string | null; isAdmin: boolean; points: number; solved: boolean; hasSolution: boolean };
};

/** Others' challenge solutions stay private until the challenge closes, so nobody can copy a winning answer. */
async function canSeeSolution(viewerId: string | null, solutionAuthorId: string, p: typeof post.$inferSelect, admin?: boolean) {
  if (p.status === "closed") return true;
  if (viewerId && (viewerId === solutionAuthorId || viewerId === p.authorId)) return true;
  return admin ?? (await isAdmin(viewerId));
}

export async function getPost(id: string, viewerId: string | null): Promise<PostView | null> {
  const db = getDb();
  const [row] = await db
    .select({ p: post, name: user.name, image: user.image })
    .from(post)
    .innerJoin(user, eq(user.id, post.authorId))
    .where(and(eq(post.id, id), isNull(post.deletedAt)));
  if (!row) return null;
  const { p } = row;
  // Discussions are shown on their lab or war room page, behind the submit-first gate.
  if (p.kind === "discussion") return null;
  const admin = await isAdmin(viewerId);
  if (p.hidden && !admin && viewerId !== p.authorId) return null;

  const allAnswers = await db
    .select({ a: answer, name: user.name, image: user.image })
    .from(answer)
    .innerJoin(user, eq(user.id, answer.authorId))
    .where(and(eq(answer.postId, id), isNull(answer.deletedAt)))
    .orderBy(desc(answer.score), asc(answer.createdAt));

  const visible = [];
  let hiddenSolutions = 0;
  for (const r of allAnswers) {
    const mine = r.a.authorId === viewerId;
    if (r.a.hidden && !admin && !mine) continue;
    if (p.kind === "challenge" && !(await canSeeSolution(viewerId, r.a.authorId, p, admin))) {
      hiddenSolutions++;
      continue;
    }
    visible.push(r);
  }

  const answerIds = visible.map((r) => r.a.id);
  const commentRows = await db
    .select({ c: comment, name: user.name, image: user.image })
    .from(comment)
    .innerJoin(user, eq(user.id, comment.authorId))
    .where(
      and(
        isNull(comment.deletedAt),
        answerIds.length
          ? or(and(eq(comment.targetType, "post"), eq(comment.targetId, id)), and(eq(comment.targetType, "answer"), inArray(comment.targetId, answerIds)))
          : and(eq(comment.targetType, "post"), eq(comment.targetId, id)),
      ),
    )
    .orderBy(asc(comment.createdAt));

  const votes = viewerId
    ? await db
        .select({ targetId: vote.targetId, value: vote.value })
        .from(vote)
        .where(and(eq(vote.userId, viewerId), inArray(vote.targetId, [id, ...answerIds])))
    : [];
  const myVote = new Map(votes.map((v) => [v.targetId, v.value]));

  const pts = await pointsByUser([p.authorId, ...visible.map((r) => r.a.authorId), ...commentRows.map((r) => r.c.authorId), ...(viewerId ? [viewerId] : [])]);
  const author = (uid: string, name: string, image: string | null): Author => ({ id: uid, name, image, points: pts.get(uid) ?? 0 });

  const comments = (type: "post" | "answer", tid: string): CommentView[] =>
    commentRows
      .filter((r) => r.c.targetType === type && r.c.targetId === tid && (!r.c.hidden || admin || r.c.authorId === viewerId))
      .map((r) => ({
        id: r.c.id,
        body: r.c.body,
        createdAt: r.c.createdAt.toISOString(),
        author: author(r.c.authorId, r.name, r.image),
        mine: r.c.authorId === viewerId,
        hidden: r.c.hidden,
      }));

  const answers: AnswerView[] = visible
    .map((r) => ({
      id: r.a.id,
      body: r.a.body,
      score: r.a.score,
      myVote: myVote.get(r.a.id) ?? 0,
      accepted: p.acceptedAnswerId === r.a.id,
      approved: r.a.approved,
      hidden: r.a.hidden,
      mine: r.a.authorId === viewerId,
      createdAt: r.a.createdAt.toISOString(),
      updatedAt: r.a.updatedAt.toISOString(),
      author: author(r.a.authorId, r.name, r.image),
      comments: comments("answer", r.a.id),
    }))
    // Accepted (or approved) first, then by votes.
    .sort((x, y) => Number(y.accepted || y.approved) - Number(x.accepted || x.approved));

  const mySolution = allAnswers.find((r) => r.a.authorId === viewerId);
  return {
    id: p.id,
    kind: p.kind,
    title: p.title,
    body: p.body,
    tags: p.tags,
    status: p.status,
    difficulty: p.difficulty,
    points: p.points,
    score: p.score,
    myVote: myVote.get(id) ?? 0,
    hidden: p.hidden,
    mine: p.authorId === viewerId,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    author: author(p.authorId, row.name, row.image),
    comments: comments("post", id),
    answers,
    hiddenSolutions,
    viewer: {
      id: viewerId,
      isAdmin: admin,
      points: viewerId ? (pts.get(viewerId) ?? 0) : 0,
      solved: Boolean(mySolution?.a.approved),
      hasSolution: Boolean(mySolution),
    },
  };
}

/* ---------- Ranking ---------- */

export type CommunityRow = { position: number; userId: string; name: string; image: string | null; points: number; answers: number; solved: number };

export async function communityLeaderboard(limit = 50): Promise<CommunityRow[]> {
  const db = getDb();
  const top = await db
    .select({
      userId: repEvent.userId,
      name: user.name,
      image: user.image,
      points: sql<number>`sum(${repEvent.points})::int`,
      answers: sql<number>`count(*) filter (where ${repEvent.reason} = 'answer_accepted')::int`,
      solved: sql<number>`count(*) filter (where ${repEvent.reason} = 'challenge_solved')::int`,
    })
    .from(repEvent)
    .innerJoin(user, eq(user.id, repEvent.userId))
    .groupBy(repEvent.userId, user.name, user.image)
    .having(sql`sum(${repEvent.points}) > 0`)
    .orderBy(sql`4 desc`, sql`max(${repEvent.createdAt}) asc`)
    .limit(limit);
  let position = 0;
  return top.map((t, i) => {
    if (i === 0 || t.points !== top[i - 1].points) position = i + 1;
    return { position, ...t };
  });
}

/** A member's community summary for their profile. */
export async function communityStanding(userId: string) {
  const db = getDb();
  const points = await memberPoints(userId);
  const n = sql<number>`count(*)::int`;
  const [[{ ahead, members }], [{ questions }], [{ answers }], [{ accepted }], [{ solved }]] = await Promise.all([
    db.execute<{ ahead: number; members: number }>(
      sql`select count(*) filter (where total > ${points})::int as ahead, count(*)::int as members
          from (select sum(${repEvent.points}) as total from ${repEvent} group by ${repEvent.userId} having sum(${repEvent.points}) > 0) t`,
    ).then((r) => r.rows),
    db.select({ questions: n }).from(post).where(and(eq(post.authorId, userId), eq(post.kind, "question"), isNull(post.deletedAt))),
    db
      .select({ answers: n })
      .from(answer)
      .innerJoin(post, eq(post.id, answer.postId))
      .where(and(eq(answer.authorId, userId), isNull(answer.deletedAt), sql`${post.kind} <> 'discussion'`)),
    db.select({ accepted: n }).from(repEvent).where(and(eq(repEvent.userId, userId), eq(repEvent.reason, "answer_accepted"))),
    db.select({ solved: n }).from(repEvent).where(and(eq(repEvent.userId, userId), eq(repEvent.reason, "challenge_solved"))),
  ]);
  const recent = await db
    .select({ reason: repEvent.reason, points: repEvent.points, refId: repEvent.refId, createdAt: repEvent.createdAt })
    .from(repEvent)
    .where(and(eq(repEvent.userId, userId), sql`${repEvent.points} <> 0`))
    .orderBy(desc(repEvent.createdAt))
    .limit(8);
  return {
    points,
    position: points > 0 ? Number(ahead) + 1 : null,
    members: Number(members),
    questions,
    answers,
    accepted,
    solved,
    recent: recent.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
  };
}
