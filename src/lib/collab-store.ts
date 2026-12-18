import "server-only";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { ReviewFields } from "@/db/schema";
import { collabCategories, collabReasons, getCohort, MAX_COHORTS, REVIEW_LIMITS, cohorts } from "@/lib/collab-rules";
import { findSecret, REP, VOTE_MIN_ACCOUNT_AGE_HOURS } from "@/lib/community-rules";
import {
  award,
  checkLinks,
  fail,
  listPosts,
  lock,
  newId,
  noExamCopy,
  pointsByUser,
  underDailyLimit,
  votePointsLeft,
  type Tx,
} from "@/lib/community-store";
import { canJoinDiscussion } from "@/lib/discussion-access";
import { parseRef } from "@/lib/discussion-rules";
import { getCatalog } from "@/lib/catalog";

const { answer, post, comment, repEvent, user, cohortMember, reviewRequest } = schema;

/* ---------- Cohorts ---------- */

export async function myCohorts(userId: string | null) {
  if (!userId) return [];
  const rows = await getDb().select({ slug: cohortMember.cohortSlug }).from(cohortMember).where(eq(cohortMember.userId, userId));
  return rows.map((r) => r.slug).filter((s) => getCohort(s));
}

export async function cohortCounts() {
  const rows = await getDb()
    .select({ slug: cohortMember.cohortSlug, n: sql<number>`count(*)::int` })
    .from(cohortMember)
    .groupBy(cohortMember.cohortSlug);
  return new Map(rows.map((r) => [r.slug, r.n]));
}

export async function joinCohort(userId: string, slug: unknown) {
  const c = getCohort(String(slug));
  if (!c) fail(404, "That cohort doesn't exist.");
  await getDb().transaction(async (tx) => {
    await lock(tx, `cohort:${userId}`);
    const mine = await tx.select({ slug: cohortMember.cohortSlug }).from(cohortMember).where(eq(cohortMember.userId, userId));
    if (mine.some((m) => m.slug === c!.slug)) return;
    if (mine.length >= MAX_COHORTS) fail(409, `You can be in up to ${MAX_COHORTS} cohorts. Leave one first.`);
    await tx.insert(cohortMember).values({ cohortSlug: c!.slug, userId }).onConflictDoNothing();
  });
  return { ok: true };
}

export async function leaveCohort(userId: string, slug: unknown) {
  await getDb()
    .delete(cohortMember)
    .where(and(eq(cohortMember.userId, userId), eq(cohortMember.cohortSlug, String(slug))));
  return { ok: true };
}

/** Collaboration points per member, from the community ledger. */
async function collabPointsByUser(ids: string[]) {
  const map = new Map<string, number>();
  if (!ids.length) return map;
  const rows = await getDb()
    .select({ userId: repEvent.userId, points: sql<number>`coalesce(sum(${repEvent.points}), 0)::int` })
    .from(repEvent)
    .where(and(inArray(repEvent.userId, ids), inArray(repEvent.reason, collabReasons)))
    .groupBy(repEvent.userId);
  for (const r of rows) map.set(r.userId, r.points);
  return map;
}

export type ReviewQueueItem = {
  answerId: string;
  title: string;
  href: string;
  authorName: string;
  mine: boolean;
  /** The viewer has submitted the same lab or war room, so they may read and review it. */
  canReview: boolean;
  reviews: number;
  requestedAt: string;
};

export async function cohortView(slug: string, viewerId: string | null) {
  const c = getCohort(slug);
  if (!c) return null;
  const cat = await getCatalog();
  const db = getDb();
  const memberRows = await db
    .select({ userId: cohortMember.userId, name: user.name, joinedAt: cohortMember.joinedAt })
    .from(cohortMember)
    .innerJoin(user, eq(user.id, cohortMember.userId))
    .where(eq(cohortMember.cohortSlug, slug));
  const collab = await collabPointsByUser(memberRows.map((m) => m.userId));
  const members = memberRows
    .map((m) => ({ userId: m.userId, name: m.name, collab: collab.get(m.userId) ?? 0 }))
    .sort((a, b) => b.collab - a.collab || a.name.localeCompare(b.name));

  const requests = await db
    .select({ answerId: reviewRequest.answerId, createdAt: reviewRequest.createdAt, authorId: answer.authorId, authorName: user.name, ref: post.ref })
    .from(reviewRequest)
    .innerJoin(answer, eq(answer.id, reviewRequest.answerId))
    .innerJoin(post, eq(post.id, answer.postId))
    .innerJoin(user, eq(user.id, answer.authorId))
    .where(and(eq(reviewRequest.cohortSlug, slug), isNull(answer.deletedAt), eq(answer.hidden, false), isNull(post.deletedAt)))
    .orderBy(desc(reviewRequest.createdAt))
    .limit(30);
  const reviewCounts = requests.length
    ? await db
        .select({ targetId: comment.targetId, n: sql<number>`count(*)::int` })
        .from(comment)
        .where(and(eq(comment.kind, "review"), isNull(comment.deletedAt), inArray(comment.targetId, requests.map((r) => r.answerId))))
        .groupBy(comment.targetId)
    : [];
  const counts = new Map(reviewCounts.map((r) => [r.targetId, r.n]));
  const queue: ReviewQueueItem[] = [];
  for (const r of requests) {
    const target = parseRef(r.ref, cat);
    if (!target) continue;
    queue.push({
      answerId: r.answerId,
      title: target.title,
      href: target.href,
      authorName: r.authorName,
      mine: r.authorId === viewerId,
      canReview: r.authorId !== viewerId && (await canJoinDiscussion(viewerId, r.ref)),
      reviews: counts.get(r.answerId) ?? 0,
      requestedAt: r.createdAt.toISOString(),
    });
  }

  const questions = await listPosts({ kind: "question", tag: c.tag, sort: "active" });
  const focus = cat.labs.filter((l) => c.tracks.includes(l.track));
  return { cohort: c, members, queue, questions: questions.items.slice(0, 8), focus, isMember: members.some((m) => m.userId === viewerId) };
}

/* ---------- Peer reviews ---------- */

/** An explanation the member may act on: a live discussion answer they have access to. */
async function discussionAnswer(tx: Tx, userId: string, answerId: unknown) {
  if (typeof answerId !== "string") fail(400, "Unknown explanation.");
  const [r] = await tx
    .select({ a: answer, ref: post.ref, kind: post.kind })
    .from(answer)
    .innerJoin(post, eq(post.id, answer.postId))
    .where(and(eq(answer.id, answerId as string), isNull(answer.deletedAt), isNull(post.deletedAt)));
  if (!r || r.kind !== "discussion" || !(await canJoinDiscussion(userId, r.ref, tx))) fail(404, "That explanation no longer exists.");
  if (r!.a.hidden) fail(409, "This explanation is under review.");
  return r!;
}

export async function requestReview(userId: string, answerId: unknown, cohortSlug: unknown) {
  const c = getCohort(String(cohortSlug));
  if (!c) fail(404, "That cohort doesn't exist.");
  await getDb().transaction(async (tx) => {
    const r = await discussionAnswer(tx, userId, answerId);
    if (r.a.authorId !== userId) fail(403, "Only the author can ask for a review.");
    const [member] = await tx
      .select({ u: cohortMember.userId })
      .from(cohortMember)
      .where(and(eq(cohortMember.userId, userId), eq(cohortMember.cohortSlug, c!.slug)));
    if (!member) fail(403, "Join the cohort first.");
    await tx
      .insert(reviewRequest)
      .values({ answerId: r.a.id, cohortSlug: c!.slug, userId })
      .onConflictDoUpdate({ target: reviewRequest.answerId, set: { cohortSlug: c!.slug, createdAt: new Date() } });
  });
  return { ok: true };
}

const reviewText = (f: ReviewFields) => `What's strong: ${f.strengths}\n\nRisk missed: ${f.risk}\n\nSuggestion: ${f.suggestion}`;

export async function addReview(userId: string, answerId: unknown, input: Record<string, unknown>) {
  const t = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const f: ReviewFields = { strengths: t(input.strengths), risk: t(input.risk), suggestion: t(input.suggestion) };
  for (const k of ["strengths", "risk", "suggestion"] as const) {
    const { min, max } = REVIEW_LIMITS[k];
    if (f[k].length < min || f[k].length > max) fail(400, `Each part of a review needs ${min} to ${max} characters.`);
  }
  const body = reviewText(f);
  const secret = findSecret(body);
  if (secret) fail(400, `This looks like it contains ${secret}. Remove it before posting.`);
  await noExamCopy(body);
  const id = newId();
  await getDb().transaction(async (tx) => {
    const r = await discussionAnswer(tx, userId, answerId);
    if (r.a.authorId === userId) fail(400, "Ask your cohort to review your own explanation instead.");
    await lock(tx, `review:${userId}:${r.a.id}`);
    const [mine] = await tx
      .select({ id: comment.id })
      .from(comment)
      .where(and(eq(comment.kind, "review"), eq(comment.targetId, r.a.id), eq(comment.authorId, userId), isNull(comment.deletedAt)));
    if (mine) fail(409, "You've already reviewed this explanation.");
    await underDailyLimit(tx, userId, "comment");
    await checkLinks(tx, userId, body);
    await tx.insert(comment).values({ id, targetType: "answer", targetId: r.a.id, authorId: userId, body, kind: "review", review: f });
  });
  return { id };
}

/** The explanation's author marks a review helpful (again to undo), which awards the reviewer. */
export async function toggleReviewHelpful(userId: string, reviewId: unknown) {
  if (typeof reviewId !== "string") fail(400, "Unknown review.");
  return getDb().transaction(async (tx) => {
    await lock(tx, `review-helpful:${reviewId}`);
    const [c] = await tx
      .select()
      .from(comment)
      .where(and(eq(comment.id, reviewId as string), eq(comment.kind, "review"), isNull(comment.deletedAt)));
    if (!c) fail(404, "That review no longer exists.");
    const r = await discussionAnswer(tx, userId, c!.targetId);
    if (r.a.authorId !== userId) fail(403, "Only the explanation's author can mark a review helpful.");
    if (c!.hidden) fail(409, "This review is under review.");
    const helpful = !c!.helpful;
    if (helpful) {
      if (!(await oldEnough(tx, userId))) fail(403, "New accounts can mark reviews helpful after their first day.");
      await underDailyLimit(tx, userId, "vote");
    }
    await tx.update(comment).set({ helpful }).where(eq(comment.id, c!.id));
    if (helpful) {
      // Reviews from day-old accounts still count as helpful, but earn nothing, so sock puppets can't farm points.
      const points = (await oldEnough(tx, c!.authorId)) ? Math.min(REP.review_helpful, await votePointsLeft(tx, c!.authorId)) : 0;
      await award(tx, c!.authorId, "review_helpful", c!.id, points, userId);
    }
    else await tx.delete(repEvent).where(and(eq(repEvent.refId, c!.id), eq(repEvent.reason, "review_helpful")));
    return { helpful };
  });
}

/** Accounts younger than a day can't hand out (or, for reviews, earn) points. */
async function oldEnough(tx: Tx, userId: string) {
  const [u] = await tx.select({ createdAt: user.createdAt }).from(user).where(eq(user.id, userId));
  return Boolean(u && Date.now() - u.createdAt.getTime() >= VOTE_MIN_ACCOUNT_AGE_HOURS * 3600_000);
}

/* ---------- Clear for beginners ---------- */

async function foundationLab(ref: string | null) {
  const cat = await getCatalog();
  const t = parseRef(ref, cat);
  return Boolean(t && t.kind === "lab" && cat.labs.find((l) => l.slug === t.slug)?.track === "foundation");
}

/** Readers mark a foundation-lab explanation "clear for beginners" (again to undo). */
export async function toggleBeginnerClear(userId: string, answerId: unknown) {
  return getDb().transaction(async (tx) => {
    const r = await discussionAnswer(tx, userId, answerId);
    if (!(await foundationLab(r.ref))) fail(400, "Beginner marks are for from-scratch foundation labs.");
    if (r.a.authorId === userId) fail(403, "You can't mark your own explanation.");
    await lock(tx, `beginner:${userId}:${r.a.id}`);
    const where = and(eq(repEvent.refId, r.a.id), eq(repEvent.reason, "beginner_clear"), eq(repEvent.actorId, userId));
    const [existing] = await tx.select({ id: repEvent.id }).from(repEvent).where(where);
    if (existing) {
      await tx.delete(repEvent).where(where);
      return { marked: false };
    }
    if (!(await oldEnough(tx, userId))) fail(403, "New accounts can mark explanations after their first day.");
    await underDailyLimit(tx, userId, "vote");
    // Zero-point rows still record the mark when the author has hit today's cap.
    await award(tx, r.a.authorId, "beginner_clear", r.a.id, Math.min(REP.beginner_clear, await votePointsLeft(tx, r.a.authorId)), userId);
    return { marked: true };
  });
}

export const isFoundationRef = foundationLab;

/* ---------- Standing ---------- */

/** A member's Collaboration points by category. Separate from XP, ranks and exams. */
export async function collabStanding(userId: string) {
  const rows = await getDb()
    .select({ reason: repEvent.reason, points: sql<number>`coalesce(sum(${repEvent.points}), 0)::int`, n: sql<number>`count(*)::int` })
    .from(repEvent)
    .where(and(eq(repEvent.userId, userId), inArray(repEvent.reason, collabReasons)))
    .groupBy(repEvent.reason);
  const categories = collabCategories.map((c) => {
    const mine = rows.filter((r) => (c.reasons as string[]).includes(r.reason));
    return { id: c.id, label: c.label, blurb: c.blurb, points: mine.reduce((a, r) => a + r.points, 0), count: mine.reduce((a, r) => a + r.n, 0) };
  });
  return { total: categories.reduce((a, c) => a + c.points, 0), categories, cohorts: await myCohorts(userId) };
}

export { cohorts, pointsByUser };
